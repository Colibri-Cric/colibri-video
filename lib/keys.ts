import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "./db";
import { aiKeys } from "./db/app-schema";
import { user } from "./db/auth-schema";
import { getSettings } from "./budget";
import { AIS, isAi, modelOf, needsSearch, SERVICES, type Ai, type Service } from "./services";

/* Keys are stored encrypted (AES-256-GCM) with a secret that is not in the database, and are never sent back to a browser. */
const master = () => { const s = process.env.BETTER_AUTH_SECRET; if (!s) throw new Error("BETTER_AUTH_SECRET is missing"); return Buffer.from(hkdfSync("sha256", s, "colibri-video", "ai keys v1", 32)) };
const bind = (owner: string | null, service: string) => Buffer.from(`${owner ?? "team"}:${service}`);
export function seal(key: string, owner: string | null, service: string) { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", master(), iv); c.setAAD(bind(owner, service)); const b = Buffer.concat([c.update(key, "utf8"), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString("base64") }
export function unseal(x: string, owner: string | null, service: string) { const b = Buffer.from(x, "base64"), d = createDecipheriv("aes-256-gcm", master(), b.subarray(0, 12)); d.setAAD(bind(owner, service)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8") }

const ENV: Record<Service, string> = { gemini: "GEMINI_API_KEY", deepseek: "DEEPSEEK_API_KEY", mistral: "MISTRAL_API_KEY", anthropic: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY", tavily: "TAVILY_API_KEY" };
type K = { key: string; own: boolean; free: boolean };
type Ring = Partial<Record<Service, K>>;
async function rings(userId: string): Promise<{ own: Ring; team: Ring }> {
  const own: Ring = {}, team: Ring = {};
  for (const s of SERVICES) { const e = process.env[ENV[s]]; if (e) team[s] = { key: e, own: false, free: false } }
  for (const r of await db.select().from(aiKeys).where(or(eq(aiKeys.userId, userId), isNull(aiKeys.userId)))) {
    try { (r.userId ? own : team)[r.service as Service] = { key: unseal(r.secret, r.userId, r.service), own: !!r.userId, free: r.free } } catch { console.warn("a stored key can no longer be read", r.service) }
  }
  return { own, team };
}
export type Search = { kind: "tavily" | "deepseek"; key: string };
export type Choice = { name: Ai; model: string; hold: number; key: string; own: boolean; free: boolean; search: Search | null };
/* the person's choice first, then their own keys, then the team's */
export async function choose(userId: string): Promise<Choice | "key" | "search"> {
  const r = await rings(userId), [u] = await db.select({ ai: user.aiChoice, team: user.teamKeys, models: user.aiModels }).from(user).where(eq(user.id, userId)), s = await getSettings();
  const own = r.own, team: Ring = u?.team ? r.team : {}; // an administrator decides who may use the team's keys
  const search = ([[own, "tavily"], [own, "deepseek"], [team, "tavily"], [team, "deepseek"]] as const).flatMap(([r, kind]) => r[kind] ? [{ kind, key: r[kind]!.key }] : [])[0] ?? null;
  const all = [...(u?.ai && isAi(u.ai) ? [[u.ai, own[u.ai] ?? team[u.ai]] as const] : []), ...AIS.map(a => [a, own[a]] as const), ...(isAi(s.provider) ? [[s.provider, team[s.provider]] as const] : []), ...AIS.map(a => [a, team[a]] as const)].filter((x): x is readonly [Ai, K] => !!x[1]);
  const ok = all.find(([a]) => !needsSearch(a) || search); if (!ok) return all.length ? "search" : "key";
  const model = modelOf(ok[0], u?.models?.[ok[0]], ok[1].free);
  return { name: ok[0], ...ok[1], model: model.id, hold: ok[1].free ? 0 : model.hold, search: ok[0] === "deepseek" && ok[1].own ? { kind: "deepseek", key: ok[1].key } : search };
}
/* what a settings page may show: the last four characters, nothing more */
export type Shown = Partial<Record<Service, { tail: string; free: boolean }>>;
export async function shownKeys(owner: string | null): Promise<Shown> { return Object.fromEntries((await db.select({ s: aiKeys.service, tail: aiKeys.tail, free: aiKeys.free }).from(aiKeys).where(owner ? eq(aiKeys.userId, owner) : isNull(aiKeys.userId))).map(r => [r.s, { tail: r.tail, free: r.free }])) }
export async function teamFree(): Promise<boolean> { return !!(await shownKeys(null)).gemini?.free }
export async function teamHas(): Promise<Service[]> { const t = await shownKeys(null); return SERVICES.filter(s => t[s] || process.env[ENV[s]]) }
export async function putKey(owner: string | null, service: Service, key: string, free: boolean) {
  const v = { secret: seal(key, owner, service), tail: key.slice(-4), free, createdAt: new Date() };
  await db.insert(aiKeys).values({ userId: owner, service, ...v }).onConflictDoUpdate({ target: [aiKeys.userId, aiKeys.service], set: v });
}
export const dropKey = (owner: string | null, service: Service) => db.delete(aiKeys).where(and(owner ? eq(aiKeys.userId, owner) : isNull(aiKeys.userId), eq(aiKeys.service, service)));

/* development only: a stand-in server for tests without real keys */
export const MOCK = process.env.NODE_ENV === "development" ? process.env.AI_MOCK_URL : undefined;
/* asks the service for something free, to know at once whether it accepts the key */
export async function testKey(service: Service, key: string): Promise<"ok" | "refused" | "offline"> {
  const url = { gemini: "https://generativelanguage.googleapis.com/v1beta/openai/models", deepseek: "https://api.deepseek.com/models", mistral: "https://api.mistral.ai/v1/models", anthropic: "https://api.anthropic.com/v1/models", openai: "https://api.openai.com/v1/models", tavily: "https://api.tavily.com/usage" }[service];
  try {
    const r = await fetch(MOCK ? `${MOCK}/models` : url, { headers: service === "anthropic" ? { "x-api-key": key, "anthropic-version": "2023-06-01" } : { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000), cache: "no-store" });
    return r.ok || r.status === 429 ? "ok" : [400, 401, 403].includes(r.status) ? "refused" : "offline";
  } catch { return "offline" }
}
