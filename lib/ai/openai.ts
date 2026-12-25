import "server-only";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { AiError, citer, price, type Meter, type Provider } from "./types";

const FAST = "gpt-6-luna";
function count(model: string, r: OpenAI.Responses.Response, m: Meter) {
  const u = r.usage, cached = u?.input_tokens_details?.cached_tokens ?? 0, t = { in: (u?.input_tokens ?? 0) - cached, cached, write: 0, out: u?.output_tokens ?? 0, searches: r.output.filter(x => x.type === "web_search_call").length };
  m.dollars += price(model, t); m.calls.push({ model: r.model, ...t });
}
function guard(e: unknown): never {
  if (e instanceof OpenAI.AuthenticationError || e instanceof OpenAI.PermissionDeniedError) throw new AiError("key");
  if (e instanceof OpenAI.RateLimitError) throw new AiError(/quota|billing/i.test(e.message) ? "credit" : "busy");
  if (e instanceof OpenAI.InternalServerError || e instanceof OpenAI.APIConnectionError) throw new AiError("busy");
  if (e instanceof OpenAI.NotFoundError) throw new AiError("model");
  throw e;
}
const refused = (r: OpenAI.Responses.Response) => r.output.some(x => x.type === "message" && x.content.some(c => c.type === "refusal"));
export function openai(key: string, quality: string): Provider {
  const client = () => new OpenAI({ apiKey: key, timeout: 240_000, maxRetries: 2 });
  return {
  async research(o, m) {
    const model = FAST, cite = citer();
    const r = await client().responses.create({ model, store: false, instructions: o.system, input: o.prompt, max_output_tokens: 12000, max_tool_calls: o.searches,
      tools: [{ type: "web_search", ...(o.country ? { user_location: { type: "approximate" as const, country: o.country } } : {}) }] }).catch(guard);
    count(model, r, m); if (refused(r)) throw new AiError("refused");
    let notes = "";
    for (const x of r.output) if (x.type === "message") for (const c of x.content) if (c.type === "output_text") {
      let t = c.text; for (const a of [...c.annotations].filter(a => a.type === "url_citation").sort((a, b) => a.start_index - b.start_index).map(a => ({ end: a.end_index, k: cite.mark(a.url.replace(/[?&]utm_source=openai$/, ""), a.title) })).reverse()) t = t.slice(0, a.end) + a.k + t.slice(a.end);
      notes += t;
    }
    return { notes, sources: cite.sources };
  },
  async json(o, m) {
    const model = o.tier === "fast" ? FAST : quality, content: OpenAI.Responses.ResponseInputContent[] = [];
    for (const i of o.images ?? []) content.push({ type: "input_text", text: i.label }, { type: "input_image", detail: "low", image_url: `data:image/jpeg;base64,${i.jpeg.toString("base64")}` });
    content.push({ type: "input_text", text: o.prompt });
    for (let attempt = 0; ; attempt++) {
      const r = await client().responses.create({ model, store: false, instructions: o.system, input: [{ role: "user", content }], max_output_tokens: o.maxTokens ?? 16000, ...(model.includes("astra") ? { reasoning: { effort: "low" as const } } : {}), text: { format: zodTextFormat(o.schema, o.name) } }).catch(guard);
      count(model, r, m); if (refused(r)) throw new AiError("refused");
      if (r.status === "completed") try { return o.schema.parse(JSON.parse(r.output_text)) } catch { /* try once more */ }
      if (attempt) throw new AiError("empty");
    }
  },
};
}
