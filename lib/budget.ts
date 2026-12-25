import "server-only";
import { and, eq, gte, sql, sum } from "drizzle-orm";
import { db } from "./db";
import { settings, usage } from "./db/app-schema";
import { user } from "./db/auth-schema";
import type { Ai } from "./services";

export type Kind = Ai | "runpod";
export class BudgetError extends Error { constructor(public who: "team" | "user", public kind: Kind) { super("budget") } }
export const monthStart = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)) };
export async function getSettings() {
  const [s] = await db.select().from(settings); if (s) return s;
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing(); return (await db.select().from(settings))[0];
}
export const capOf = (s: Awaited<ReturnType<typeof getSettings>>, k: Kind) => ({ gemini: s.geminiCents, deepseek: s.deepseekCents, mistral: s.mistralCents, anthropic: s.anthropicCents, openai: s.openaiCents, runpod: s.runpodCents })[k];

/* Holds an estimate before any paid work starts, so parallel requests can never pass the monthly limit together. Amounts in dollars. */
export async function reserve(o: { userId: string; videoId: string; kind: Kind; dollars: number; own?: boolean }): Promise<string> {
  const s = await getSettings(), est = Math.round(o.dollars * 1e6), from = monthStart();
  if (o.own) return (await db.insert(usage).values({ userId: o.userId, videoId: o.videoId, kind: o.kind, cost: est, own: true }).returning({ id: usage.id }))[0].id;
  return db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(7310)`);
    const total = async (w: ReturnType<typeof eq>) => Number((await tx.select({ n: sum(usage.cost) }).from(usage).where(and(w, eq(usage.own, false), gte(usage.createdAt, from))))[0].n ?? 0);
    if (await total(eq(usage.kind, o.kind)) + est > capOf(s, o.kind) * 1e4) throw new BudgetError("team", o.kind);
    const [u] = await tx.select({ limit: user.limitCents }).from(user).where(eq(user.id, o.userId));
    if (u?.limit != null && await total(eq(usage.userId, o.userId)) + est > u.limit * 1e4) throw new BudgetError("user", o.kind);
    return (await tx.insert(usage).values({ userId: o.userId, videoId: o.videoId, kind: o.kind, cost: est }).returning({ id: usage.id }))[0].id;
  });
}
export async function settle(id: string | null, dollars: number | null, detail: Record<string, unknown> = {}) { // null = keep the amount set aside
  if (id) await db.update(usage).set({ ...(dollars === null ? {} : { cost: Math.round(dollars * 1e6) }), settled: true, detail }).where(and(eq(usage.id, id), eq(usage.settled, false)));
}
export async function monthUsage(userId?: string) {
  const rows = await db.select({ kind: usage.kind, own: usage.own, n: sum(usage.cost), videos: sql<number>`count(distinct ${usage.videoId})` }).from(usage).where(and(gte(usage.createdAt, monthStart()), userId ? eq(usage.userId, userId) : undefined)).groupBy(usage.kind, usage.own);
  /* total = the team's money; own = paid by people with their own keys */
  const r = { gemini: 0, deepseek: 0, mistral: 0, anthropic: 0, openai: 0, runpod: 0, total: 0, own: 0 }; for (const x of rows) { const n = Number(x.n) / 1e6; if (x.own) r.own += n; else { r[x.kind as Kind] = n; r.total += n } } return r;
}
export async function usageByUser() {
  return db.select({ userId: usage.userId, kind: usage.kind, n: sum(usage.cost).mapWith(Number) }).from(usage).where(and(eq(usage.own, false), gte(usage.createdAt, monthStart()))).groupBy(usage.userId, usage.kind);
}
