import "server-only";
import { MOCK, type Search } from "../keys";
import { AiError } from "./types";
export type Hit = { title: string; url: string; text: string };
/* one web search, with the passages of each page that answer it */
export async function webSearch(s: Search, query: string): Promise<{ hits: Hit[]; dollars: number }> {
  const tavily = s.kind === "tavily", url = tavily ? "https://api.tavily.com/search" : "https://api.deepseek.com/v1/tools/search";
  const r = await fetch(MOCK ? `${MOCK}/search` : url, { method: "POST", headers: { Authorization: `Bearer ${s.key}`, "Content-Type": "application/json" }, body: JSON.stringify(tavily ? { query, search_depth: "basic", max_results: 5 } : { query, count: 5, need_content: true }), signal: AbortSignal.timeout(40000), cache: "no-store" }).catch(() => { throw new AiError("busy") });
  if (!r.ok) throw new AiError(r.status === 401 || r.status === 403 ? "searchkey" : [402, 432, 433].includes(r.status) ? "searchquota" : "busy");
  const list = ((await r.json()) as { results?: { title?: string; url?: string; content?: string; summary?: string }[] }).results ?? [];
  return { hits: list.flatMap(x => /^https?:\/\//.test(x.url ?? "") && (x.content || x.summary) ? [{ title: (x.title || x.url!).slice(0, 200), url: x.url!, text: (x.content || x.summary)!.replace(/\s+/g, " ").slice(0, 2500) }] : []), dollars: tavily ? 0 : .00075 };
}
