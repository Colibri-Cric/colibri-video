import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AiError, citer, price, type Meter, type Provider } from "./types";

const FAST = "claude-haiku-5-5";
type Msg = Anthropic.Beta.BetaMessage;
function count(model: string, r: Msg, m: Meter) {
  const u = r.usage, t = { in: u.input_tokens, cached: u.cache_read_input_tokens ?? 0, write: u.cache_creation_input_tokens ?? 0, out: u.output_tokens, searches: u.server_tool_use?.web_search_requests ?? 0 };
  m.dollars += price(model, t); m.calls.push({ model: r.model, ...t });
}
function guard(e: unknown): never {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new AiError("key");
  if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError || e instanceof Anthropic.APIConnectionError) throw new AiError("busy");
  if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message)) throw new AiError("credit");
  if (e instanceof Anthropic.NotFoundError) throw new AiError("model");
  throw e;
}
export function anthropic(key: string, quality: string): Provider {
  const client = () => new Anthropic({ apiKey: key, timeout: 240_000, maxRetries: 2 });
  return {
  async research(o, m) {
    const model = FAST, messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: o.prompt }], cite = citer(); let notes = "";
    for (let i = 0; i < 5; i++) {
      const r = await client().beta.messages.create({ model, max_tokens: 12000, system: o.system, messages, output_config: { effort: "medium" },
        tools: [{ type: "web_search_20260318", name: "web_search", max_uses: o.searches, allowed_callers: ["direct"], ...(o.country ? { user_location: { type: "approximate" as const, country: o.country } } : {}) }] }).catch(guard);
      count(model, r, m);
      for (const b of r.content) if (b.type === "text") notes += b.text + [...new Set((b.citations ?? []).flatMap(c => c.type === "web_search_result_location" ? [cite.mark(c.url, c.title ?? "")] : []))].join("");
      if (r.stop_reason === "refusal") throw new AiError("refused");
      if (r.stop_reason !== "pause_turn") break;
      messages.push({ role: "assistant", content: r.content as Anthropic.Beta.BetaContentBlockParam[] });
    }
    return { notes, sources: cite.sources };
  },
  async json(o, m) {
    const model = o.tier === "fast" ? FAST : quality, content: Anthropic.Beta.BetaContentBlockParam[] = [];
    for (const i of o.images ?? []) content.push({ type: "text", text: i.label }, { type: "image", source: { type: "base64", media_type: "image/jpeg", data: i.jpeg.toString("base64") } });
    content.push({ type: "text", text: o.prompt });
    for (let attempt = 0; ; attempt++) {
      /* on a safety refusal the API retries by itself on another model; Haiku has no such fallback */
      const r = await client().beta.messages.create({ model, max_tokens: o.maxTokens ?? 16000, system: o.system, messages: [{ role: "user", content }], output_config: { effort: o.tier === "fast" || model.includes("fable") ? "low" : "medium", format: betaZodOutputFormat(o.schema) },
        ...(model !== FAST ? { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const } : {}) }).catch(guard);
      count(model, r, m);
      if (r.stop_reason === "refusal") throw new AiError("refused");
      if (r.stop_reason === "end_turn") { const t = r.content.flatMap(b => b.type === "text" ? [b.text] : []).join(""); try { return o.schema.parse(JSON.parse(t)) } catch { /* try once more */ } }
      if (attempt) throw new AiError("empty");
    }
  },
};
}
