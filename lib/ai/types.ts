import type { z } from "zod";
export type Tier = "fast" | "quality";
export type Research = { notes: string; sources: { title: string; url: string }[] };
export type Meter = { dollars: number; calls: Record<string, unknown>[] };
export interface Provider {
  research(o: { system: string; prompt: string; searches: number; country?: string }, m: Meter): Promise<Research>;
  json<T extends z.ZodType>(o: { tier: Tier; system: string; prompt: string; schema: T; name: string; images?: { label: string; jpeg: Buffer }[]; maxTokens?: number }, m: Meter): Promise<z.infer<T>>;
}
export class AiError extends Error { constructor(public code: "refused" | "empty" | "key" | "busy" | "credit" | "search" | "searchkey" | "searchquota" | "model") { super(code) } }

/* $ per million tokens, checked on 2026-12-25. above = price once the prompt passes "over" tokens. */
type P = { in: number; cached: number; write: number; out: number; over?: number; above?: { in: number; cached: number; write: number; out: number } };
export const PRICES: Record<string, P> = {
  "claude-haiku-5-5": { in: .1, cached: .01, write: .125, out: .5, over: 100_000, above: { in: .5, cached: .05, write: .625, out: 2.5 } },
  "claude-fable-5-2": { in: 8, cached: .2, write: 10, out: 40 },
  "claude-opus-5-6": { in: 4, cached: .2, write: 5, out: 20 },
  "claude-sonnet-5-6": { in: 2, cached: .1, write: 2.5, out: 10 },
  /* Gemini 3.8 Flash is half price until the end of 2026 */
  "gemini-4-carbon": { in: 4, cached: .2, write: 4, out: 20 },
  "gemini-4-neon": { in: 3, cached: .15, write: 3, out: 15 },
  "gemini-helium": { in: 1.5, cached: .075, write: 1.5, out: 7.5 },
  "gemini-3.8-flash": { in: 1.5, cached: .15, write: 1.5, out: 7.5 },
  "gemini-3.5-flash-lite": { in: .3, cached: .03, write: .3, out: 2.5 },
  /* DeepSeek at its peak price; half of it outside peak hours, see below */
  "deepseek-flash": { in: .3, cached: .006, write: .3, out: 1.2 },
  "deepseek-v4-pro": { in: 1.32, cached: .044, write: 1.32, out: 3.96 },
  "mistral-large-latest": { in: .7, cached: .07, write: .7, out: 2.1 },
  "mistral-small-latest": { in: .15, cached: .15, write: .15, out: .6 },
  "gpt-6-luna": { in: .1, cached: .01, write: .1, out: .5, over: 272_000, above: { in: .2, cached: .02, write: .2, out: .75 } },
  "gpt-6.1-terra": { in: 1, cached: .05, write: 1.25, out: 5, over: 272_000, above: { in: 2, cached: .1, write: 2.5, out: 7.5 } },
  "gpt-6.3-astra": { in: 8, cached: .4, write: 10, out: 40, over: 272_000, above: { in: 16, cached: .8, write: 20, out: 60 } },
  "gpt-6.2-sol": { in: 2, cached: .1, write: 2, out: 10, over: 272_000, above: { in: 4, cached: .2, write: 4, out: 15 } },
};
export const SEARCH = 0.01;
const peak = (d: Date) => { const h = d.getUTCHours(), w = d.getUTCDay(); return w > 0 && w < 6 && ((h >= 1 && h < 4) || (h >= 6 && h < 10)) };
export function price(model: string, t: { in: number; cached: number; write: number; out: number; searches?: number }, now = new Date()) {
  const p = PRICES[model], r = p.over && t.in + t.cached + t.write > p.over ? p.above! : p;
  return (t.in * r.in + t.cached * r.cached + t.write * r.write + t.out * r.out) / 1e6 * (model.startsWith("deepseek") && !peak(now) ? .5 : 1) + (t.searches ?? 0) * SEARCH;
}
/* numbered markers [S1] after each cited passage */
export function citer() { const sources: { title: string; url: string }[] = []; return { sources, mark(url: string, title: string) { let i = sources.findIndex(s => s.url === url); if (i < 0) i = sources.push({ url, title: title || url }) - 1; return `[S${i + 1}]` } } }
