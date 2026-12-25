import "server-only";
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";
import { MOCK, type Choice } from "../keys";
import { SEARCHED } from "./prompts";
import { webSearch, type Hit } from "./search";
import { AiError, citer, price, type Meter, type Provider, type Tier } from "./types";

/* Gemini, DeepSeek and Mistral speak the same language as OpenAI's older interface. Models are tried in order when a free quota is used up. */
type Name = "gemini" | "deepseek" | "mistral";
const BASE: Record<Name, string> = { gemini: "https://generativelanguage.googleapis.com/v1beta/openai/", deepseek: "https://api.deepseek.com", mistral: "https://api.mistral.ai/v1" };
const MODEL: Record<Name, Record<Tier, string[]>> = {
  gemini: { fast: ["gemini-3.5-flash-lite"], quality: ["gemini-helium", "gemini-3.8-flash", "gemini-3.5-flash-lite"] },
  deepseek: { fast: ["deepseek-flash"], quality: [] },
  mistral: { fast: ["mistral-small-latest"], quality: [] },
};
const Queries = z.object({ queries: z.array(z.string()) });
function guard(e: unknown): never {
  if (e instanceof AiError) throw e;
  if (e instanceof OpenAI.APIError) {
    if (e.status === 401 || e.status === 403 || (e.status === 400 && /api.?key/i.test(e.message))) throw new AiError("key");
    if (e.status === 402) throw new AiError("credit");
    if (e.status === 429 || e.status === undefined || e.status >= 500) throw new AiError("busy");
  }
  if (e instanceof OpenAI.NotFoundError) throw new AiError("model");
  throw e;
}
export function chat(c: Choice): Provider {
  const name = c.name as Name, client = new OpenAI({ apiKey: c.key, baseURL: MOCK ?? BASE[name], timeout: 200_000, maxRetries: 1 });
  type Body = Omit<OpenAI.ChatCompletionCreateParamsNonStreaming, "model">;
  async function ask(tier: Tier, body: Body, m: Meter) {
    const models = tier === "fast" ? MODEL[name].fast : [c.model, ...(name === "gemini" ? MODEL.gemini.quality.filter(x => x !== c.model) : [])]; // Gemini: the next one takes over when a quota is reached
    for (let i = 0; ; i++) try {
      const effort = name === "mistral" ? (tier === "fast" ? "none" : "medium") : name === "deepseek" && tier === "fast" ? undefined : "low";
      const r = await client.chat.completions.create({ ...body, model: models[i], ...(effort ? { reasoning_effort: effort } : {}), ...(name === "deepseek" && tier === "fast" ? { thinking: { type: "disabled" } } : {}) } as OpenAI.ChatCompletionCreateParamsNonStreaming);
      const u = r.usage as (OpenAI.CompletionUsage & { prompt_cache_hit_tokens?: number }) | undefined, cached = u?.prompt_cache_hit_tokens ?? u?.prompt_tokens_details?.cached_tokens ?? 0;
      /* total minus prompt: some services leave the thinking part out of completion_tokens */
      const t = { in: Math.max(0, (u?.prompt_tokens ?? 0) - cached), cached, write: 0, out: Math.max(u?.completion_tokens ?? 0, (u?.total_tokens ?? 0) - (u?.prompt_tokens ?? 0)) };
      m.dollars += c.free ? 0 : price(models[i], t); m.calls.push({ model: models[i], ...t });
      const x = r.choices[0]; if (!x || x.finish_reason === "content_filter" || x.message.refusal) throw new AiError("refused");
      /* Mistral returns parts when it thinks: only the answer is kept */
      const raw = x.message.content as unknown, text = Array.isArray(raw) ? raw.flatMap((p: { type?: string; text?: string }) => p.type === "text" && p.text ? [p.text] : []).join("") : String(raw ?? "");
      return { text, done: x.finish_reason === "stop" };
    } catch (e) { if (!(e instanceof OpenAI.APIError && (e.status === 429 || e.status === 503 || e.status === 404)) || i + 1 >= models.length) guard(e) }
  }
  const self: Provider = {
    async research(o, m) {
      if (!c.search) throw new AiError("search");
      const search = c.search, { queries } = await self.json({ tier: "fast", name: "queries", schema: Queries, maxTokens: 3000, system: "You plan web searches for a researcher. Give short search-engine queries, each on a different aspect: key figures with their source, causes, places, misconceptions, practical help. Mix French and English when sources exist in both. Name the country or region.", prompt: `${o.prompt}\n\nGive ${o.searches} queries.` }, m);
      const list = [...new Set(queries.map(q => q.trim().slice(0, 300)).filter(Boolean))].slice(0, o.searches); if (!list.length) throw new AiError("empty");
      const got = await Promise.allSettled(list.map(q => webSearch(search, q))), ok = got.flatMap(g => g.status === "fulfilled" ? [g.value] : []);
      if (!ok.length) throw (got[0] as PromiseRejectedResult).reason;
      m.dollars += ok.reduce((a, g) => a + g.dollars, 0); m.calls.push({ search: search.kind, searches: ok.length });
      const hits = [...new Map(ok.flatMap(g => g.hits).map(h => [h.url, h])).values()] as Hit[]; if (!hits.length) return { notes: "", sources: [] };
      const { text } = await ask("quality", { max_tokens: 12000, messages: [{ role: "system", content: `${o.system}\n\n${SEARCHED}` }, { role: "user", content: `${o.prompt}\n\n<results>\n${hits.map((h, i) => `[S${i + 1}] ${h.title} (${h.url})\n${h.text}`).join("\n\n")}\n</results>` }] }, m);
      /* only sources really cited are kept, and a number that was never given is dropped */
      const cite = citer(), notes = text.replace(/\[(S\d+(?:\s*[,;]\s*S?\d+)*)\]/g, (_, l: string) => [...l.matchAll(/\d+/g)].map(n => { const h = hits[Number(n[0]) - 1]; return h ? cite.mark(h.url, h.title) : "" }).join(""));
      return { notes, sources: cite.sources };
    },
    async json(o, m) {
      const format = zodResponseFormat(o.schema, o.name), content: OpenAI.ChatCompletionContentPart[] = [];
      for (const i of o.images ?? []) content.push({ type: "text", text: i.label }, { type: "image_url", image_url: { url: `data:image/jpeg;base64,${i.jpeg.toString("base64")}`, ...(name === "deepseek" ? { detail: "low" as const } : {}) } });
      content.push({ type: "text", text: o.prompt });
      /* DeepSeek only promises valid JSON, so the expected shape goes in the instructions; every answer is checked below anyway */
      const system = name === "deepseek" ? `${o.system}\n\nAnswer only with a JSON object that follows this JSON schema, with every field present:\n${JSON.stringify(format.json_schema.schema)}` : o.system;
      for (let attempt = 0; ; attempt++) {
        const r = await ask(o.tier, { max_tokens: o.maxTokens ?? 16000, messages: [{ role: "system", content: system }, { role: "user", content }], response_format: name === "deepseek" ? { type: "json_object" } : format }, m);
        if (r.done) try { return o.schema.parse(JSON.parse(r.text.replace(/^\s*```(?:json)?|```\s*$/g, ""))) } catch { /* try once more */ }
        if (attempt) throw new AiError("empty");
      }
    },
  };
  return self;
}
