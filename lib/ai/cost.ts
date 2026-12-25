import { price, SEARCH } from "./types";
import type { Ai } from "../services";
/* What one script should cost, before any is made: typical sizes, not measured yet. To adjust with the real costs kept in the usage table. */
const PEAK = new Date("2026-12-07T02:00:00Z"), FAST: Record<Ai, string> = { gemini: "gemini-3.5-flash-lite", deepseek: "deepseek-flash", mistral: "mistral-small-latest", anthropic: "claude-haiku-5-5", openai: "gpt-6-luna" };
export function estimate(a: Ai, model: string) {
  const own = a === "anthropic" || a === "openai"; // these two search the web by themselves, with their cheap model
  return price(FAST[a], { in: 35_000, cached: 0, write: 0, out: 5000 }, PEAK) + (own ? 6 * SEARCH : 0) + price(model, { in: own ? 15_000 : 40_000, cached: 0, write: 0, out: own ? 10_000 : 14_000 }, PEAK);
}
