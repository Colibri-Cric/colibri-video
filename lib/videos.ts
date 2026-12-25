import "server-only";
import { and, desc, eq, inArray, isNotNull, lt } from "drizzle-orm";
import { db } from "./db";
import { brands, images, usage, videos } from "./db/app-schema";
import { BudgetError, getSettings, reserve, settle } from "./budget";
import { illustrate, matchUploads, writeScript } from "./ai";
import { AiError, type Meter } from "./ai/types";
import { buildDoc, parts } from "./compile";
import { APP_URL, RUNPOD_RATE } from "./env";
import { choose } from "./keys";
import * as runpod from "./runpod";
import { needsContactCheck, type Lang, type Scene, type SceneImage, type Script, type ScriptEdit, type Timing } from "./script";
import { link, newId, remove } from "./storage";
import { backupVoices, voiceCredit, voiceOk } from "./voices";
import type { User } from "./auth";
import type { z } from "zod";

export type Video = typeof videos.$inferSelect;
export class Stop extends Error { constructor(public code: string) { super(code) } }
export const DEFAULT_BRAND = { name: "Colibri & Co", color: "#1f6feb", logo: "" };
const MAX = 155;
const RENDER_HOLD = .15; // dollars held while a job runs, then replaced by the real cost

/* a person sees their own videos; administrators see all */
export async function getVideo(id: string, u: Pick<User, "id" | "role">): Promise<Video | null> {
  const [v] = await db.select().from(videos).where(eq(videos.id, id)); return v && (v.userId === u.id || u.role === "admin") ? v : null;
}
export const listVideos = (u: Pick<User, "id" | "role">, all = false) => db.select().from(videos).where(all && u.role === "admin" ? undefined : eq(videos.userId, u.id)).orderBy(desc(videos.createdAt)).limit(200);
export async function brandOf(v: Pick<Video, "brandId">) { const [b] = v.brandId ? await db.select().from(brands).where(eq(brands.id, v.brandId)) : []; return b ? { name: b.name, color: b.color, logo: b.logoPath ?? "" } : DEFAULT_BRAND }

/* everyone whose work appears must be credited, including the voices whose licence asks for it */
export async function credits(v: Pick<Video, "id" | "script" | "voice" | "lang">) {
  const used = new Set(v.script?.scenes.flatMap(s => s.images.map(i => i.id)) ?? []), rows = used.size ? await db.select().from(images).where(and(eq(images.videoId, v.id), inArray(images.id, [...used]))) : [];
  const fr = v.lang === "fr", vc = await voiceCredit(v.voice), names = [...new Set(rows.filter(r => r.author).map(r => `${r.author}${r.licence ? ` (${r.licence})` : ""}`))];
  const short = [names.length ? `Photos : ${names.join(", ")}.` : "", vc ? `${fr ? "Voix de référence" : "Reference voice"} : ${vc}.` : ""].filter(Boolean).join(" ").replace(/ :/g, fr ? " :" : ":");
  const full = [...new Set(rows.filter(r => r.author).map(r => `Photo${fr ? " " : ""}: ${r.author}${r.licence ? `, ${r.licence}` : ""}${r.pageUrl ? `, ${r.pageUrl}` : ""}`))];
  if (vc) full.push(`${fr ? "Voix de référence " : "Reference voice"}: ${vc}`);
  if (rows.some(r => r.pageUrl)) full.push(fr ? "Images recadrées." : "Images cropped.");
  full.push(fr ? "Musique et voix générées par ordinateur." : "Computer-generated music and voice."); return { short, full };
}
export async function docFor(v: Video) {
  if (!v.script) throw new Stop("other"); const b = await brandOf(v);
  return buildDoc({ script: v.script, lang: v.lang as Lang, voice: v.voice, sources: v.sources, brand: b, timing: v.timing, url: p => p, authors: (await credits(v)).short, speed: v.speed });
}

/* ---------- 1. research and script ---------- */
const fail = (id: string, code: string, status = "failed") => db.update(videos).set({ status, error: code, step: "" }).where(eq(videos.id, id));
const codeOf = (e: unknown) => e instanceof Stop ? e.code : e instanceof BudgetError ? `budget_${e.who}` : e instanceof AiError ? (e.code === "empty" ? "other" : e.code) : (e as Error)?.message === "no sources" ? "nosources" : "other";
/* reserves the budget now, so the person is told at once; returns the long work to run afterwards */
export async function beginScript(v: Video): Promise<() => Promise<void>> {
  const who = await choose(v.userId); if (typeof who === "string") throw new Stop(who === "key" ? "nokey" : who);
  const [claimed] = await db.update(videos).set({ status: "researching", step: "research", error: null }).where(and(eq(videos.id, v.id), inArray(videos.status, ["new", "failed"]))).returning();
  if (!claimed) throw new Stop("running");
  let hold: string; try { hold = await reserve({ userId: v.userId, videoId: v.id, kind: who.name, own: who.own, dollars: who.hold }) } catch (e) { await fail(v.id, codeOf(e)); throw new Stop(codeOf(e)) }
  await db.update(videos).set({ usageId: hold, provider: who.name }).where(eq(videos.id, v.id));
  return async () => {
    const m: Meter = { dollars: 0, calls: [] }, step = async (s: string) => { await db.update(videos).set({ step: s }).where(eq(videos.id, v.id)) };
    try {
      const { script, sources } = await writeScript(who, { domain: v.domain, title: v.title, audience: v.audience, lang: v.lang as Lang, seconds: v.seconds, speed: v.speed, details: v.details }, m, step);
      await step("photos");
      const mine = await db.select().from(images).where(and(eq(images.videoId, v.id), eq(images.uploaded, true)));
      if (mine.length) await matchUploads(who, script, mine, m).catch(e => console.warn("uploads not placed", e.message));
      await illustrate(who, v.id, script, m);
      await db.update(videos).set({ script, sources, status: "review", step: "" }).where(and(eq(videos.id, v.id), eq(videos.status, "researching")));
    } catch (e) { console.error("script failed", v.id, (e as Error).message); await fail(v.id, codeOf(e)) }
    finally { await settle(hold, m.dollars, { calls: m.calls }) }
  };
}

/* ---------- 2. corrections ---------- */
export async function saveEdit(v: Video, e: z.infer<typeof ScriptEdit>): Promise<Script> {
  if (!v.script) throw new Stop("other"); if (["queued", "rendering", "researching"].includes(v.status)) throw new Stop("running");
  const rows = new Map((await db.select().from(images).where(eq(images.videoId, v.id))).map(r => [r.id, r])), old = new Map(v.script.scenes.map(s => [s.id, s])), had = new Map(v.script.scenes.flatMap(s => s.images).map(i => [i.id, i]));
  const scenes = e.scenes.flatMap((x): Scene[] => { const s = old.get(x.id); if (!s) return [];
    const imgs = x.images.flatMap((id): SceneImage[] => { const r = rows.get(id), k = had.get(id); return r ? [{ id, path: r.path, credit: r.credit, fx: k?.fx ?? .5, fy: k?.fy ?? .42 }] : [] });
    const items = x.items.length === s.items.length ? s.items.map((it, i) => ({ ...it, ...x.items[i] })) : s.items;
    return [{ ...s, text: x.text.replace(/\s+/g, " "), headline: x.headline, sub: x.sub, note: x.note, value: x.value, items, images: imgs, warning: x.text === s.text ? s.warning : undefined }] });
  if (!scenes.length) throw new Stop("other");
  const script = { ...v.script, scenes, caption: e.caption, hashtags: e.hashtags, contactsChecked: e.contactsChecked };
  await db.update(videos).set({ script, ...(e.speed ? { speed: e.speed } : {}) }).where(eq(videos.id, v.id)); return script;
}

/* ---------- 3. voice and video ---------- */
export async function startRender(id: string, u: User) {
  const v = await getVideo(id, u); if (!v?.script) throw new Stop("other"); const script = v.script;
  if (!runpod.workerReady()) throw new Stop("worker");
  if (!await voiceOk(v.voice, v.lang as Lang)) throw new Stop("voice");
  if (needsContactCheck(script) && !script.contactsChecked) throw new Stop("contacts");
  const built = await docFor(v); if (built.doc.end > MAX) throw new Stop("long");
  const [claimed] = await db.update(videos).set({ status: "queued", step: "queue", progress: 0, error: null, jobId: null }).where(and(eq(videos.id, id), inArray(videos.status, ["review", "done", "failed"]))).returning();
  if (!claimed) throw new Stop("running");
  const back = v.status === "failed" ? "review" : v.status; let hold = "";
  try {
    hold = await reserve({ userId: v.userId, videoId: v.id, kind: "runpod", dollars: RENDER_HOLD });
    const lang = v.lang as Lang, out = `video/${newId()}.mp4`, H = 3 * 3600, files: Record<string, string> = {}, b = await brandOf(v);
    for (const p of new Set([...script.scenes.flatMap(s => s.images.map(i => i.path)), b.logo].filter(Boolean))) files[p] = await link("get", p, H);
    const list = await Promise.all(parts(script, lang, v.voice).map(async p => { const m = v.timing[p.id]; if (m && m.key === p.key) return { id: p.id, key: p.key, say: p.say, cached: { url: await link("get", m.path, H), path: m.path, dur: m.dur, words: m.words } }; const path = `audio/${newId()}.flac`; return { id: p.id, key: p.key, say: p.say, path, put: await link("put", path, H, "audio/flac") } }));
    const job = await runpod.run({ lang, voice: v.voice, ref: { wav: await link("get", `ref/${v.voice}.wav`, H), txt: await link("get", `ref/${v.voice}.txt`, H) }, parts: list, compile: { script, lang, voice: v.voice, sources: v.sources, brand: b, authors: (await credits(v)).short, speed: v.speed }, files, out: await link("put", out, H, "video/mp4") }, callback());
    await db.update(videos).set({ jobId: job.id, usageId: hold, pendingPath: out }).where(eq(videos.id, id));
  } catch (e) {
    if (hold) await settle(hold, 0, { error: "not started" }); await db.update(videos).set({ status: back, step: "" }).where(eq(videos.id, id));
    if (!(e instanceof BudgetError)) console.error("render not started", (e as Error).message); throw new Stop(e instanceof BudgetError ? codeOf(e) : "render");
  }
}
type Out = { duration?: number; timing: Record<string, Timing>; failed?: string };
/* asks the video service where a job stands. Called while someone watches the page, by its callback, and once a day. */
export async function sync(v: Video): Promise<Video> {
  const age = Date.now() - v.updatedAt.getTime();
  if (v.status === "researching" && age > 6 * 60_000) { await settle(v.usageId, null, { error: "stopped" }); await fail(v.id, "late"); return reload(v) }
  if (!["queued", "rendering"].includes(v.status)) return v;
  if (!v.jobId) { if (age > 2 * 60_000) { await fail(v.id, "render", "review"); return reload(v) } return v }
  let j: runpod.Job; try { j = await runpod.status(v.jobId) } catch (e) { if ((e as { status?: number }).status === 404) { await settle(v.usageId, RENDER_HOLD, { error: "job lost" }); await endFailed(v) } return reload(v) }
  const mine = and(eq(videos.id, v.id), eq(videos.jobId, v.jobId), inArray(videos.status, ["queued", "rendering"]));
  if (j.status === "IN_QUEUE") return v;
  if (j.status === "IN_PROGRESS") { const o = (typeof j.output === "object" && j.output ? j.output : {}) as { step?: string; progress?: number }; const step = o.step && /^\w{1,12}$/.test(o.step) ? o.step : v.step === "queue" ? "voice" : v.step, progress = Math.max(v.progress, Math.min(99, Math.round(Number(o.progress) || 0))); if (v.status !== "rendering" || step !== v.step || progress !== v.progress) await db.update(videos).set({ status: "rendering", step, progress }).where(mine); return reload(v) }
  await settle(v.usageId, (j.executionTime ?? 0) / 1000 * RUNPOD_RATE, { ms: j.executionTime, status: j.status });
  const out = j.output as Out | undefined;
  if (j.status !== "COMPLETED" || !out?.duration || !out.timing) { console.error("render failed", v.id, j.status, String(out?.failed ?? j.error ?? "").slice(0, 900)); if (j.status === "COMPLETED" && out?.timing && Object.keys(out.timing).length) await keepVoice(v, out.timing); await endFailed(v); return reload(v) }
  const days = (await getSettings()).keepDays, [won] = await db.update(videos).set({ status: "done", step: "", progress: 100, error: null, videoPath: v.pendingPath, pendingPath: null, duration: Math.round(out.duration), doneAt: new Date(), timing: out.timing, expiresAt: new Date(Date.now() + days * 864e5), downloadedAt: null }).where(mine).returning();
  if (won) { const keep = new Set(Object.values(out.timing).map(t => t.path)); await remove([v.videoPath, ...Object.values(v.timing).map(t => t.path).filter(p => !keep.has(p))]).catch(e => console.warn("cleanup", e.message)) }
  return reload(v);
}
const reload = async (v: Video) => (await db.select().from(videos).where(eq(videos.id, v.id)))[0] ?? v;
/* recordings made before the failure are kept: the next try reuses them at no cost */
async function keepVoice(v: Video, made: Record<string, Timing>) {
  const timing = { ...v.timing, ...made }, keep = new Set(Object.values(timing).map(t => t.path));
  const [ok] = await db.update(videos).set({ timing }).where(and(eq(videos.id, v.id), eq(videos.jobId, v.jobId!), inArray(videos.status, ["queued", "rendering"]))).returning();
  if (ok) await remove(Object.values(v.timing).map(t => t.path).filter(p => !keep.has(p))).catch(e => console.warn("cleanup", e.message));
}
const endFailed = async (v: Video) => { await fail(v.id, "render", v.videoPath ? "done" : "review"); await remove([v.pendingPath]).catch(() => {}) };
export async function stopRender(v: Video) { if (v.jobId && ["queued", "rendering"].includes(v.status)) { await runpod.cancel(v.jobId).catch(() => {}); return sync(v) } return v }

/* ---------- 4. deletion ---------- */
export async function deleteFiles(v: Video) {
  await remove([v.videoPath, ...Object.values(v.timing).map(t => t.path)]);
  await db.update(videos).set({ videoPath: null, timing: {}, expiresAt: null, duration: null, ...(v.status === "done" ? { status: "review" } : {}) }).where(eq(videos.id, v.id));
}
export async function deleteAll(v: Video) {
  await stopRender(v); const imgs = await db.select({ path: images.path }).from(images).where(eq(images.videoId, v.id));
  await remove([v.videoPath, v.pendingPath, ...Object.values(v.timing).map(t => t.path), ...imgs.map(i => i.path)]); await db.delete(videos).where(eq(videos.id, v.id));
}
/* daily: closes forgotten jobs, then deletes finished videos whose time is over */
export async function daily() {
  for (const v of await db.select().from(videos).where(inArray(videos.status, ["queued", "rendering", "researching"]))) await sync(v).catch(e => console.error("sync", v.id, e.message));
  const old = await db.select().from(videos).where(and(isNotNull(videos.expiresAt), lt(videos.expiresAt, new Date()), inArray(videos.status, ["done", "review", "failed"]))); let n = 0;
  for (const v of old) try { await deleteFiles(v); n++ } catch (e) { console.error("delete", v.id, (e as Error).message) }
  return { deleted: n, voicesCopied: await backupVoices() };
}
export const openJobs = (jobId: string) => db.select().from(videos).where(eq(videos.jobId, jobId));
export const costOf = async (id: string) => (await db.select({ cost: usage.cost, kind: usage.kind }).from(usage).where(eq(usage.videoId, id))).reduce((a, r) => { a[r.kind === "runpod" ? "video" : "ai"] += r.cost / 1e6; return a }, { ai: 0, video: 0 });
export const callback = () => APP_URL.startsWith("https://") ? `${APP_URL}/api/runpod` : undefined;

/* a script written elsewhere (Claude, through the connection): saved at once, photos added just after */
export async function beginDraft(v: Video, script: Script, sources: Video["sources"], photos: (id: string, s: Script) => Promise<void>): Promise<() => Promise<void>> {
  const [ok] = await db.update(videos).set({ script, sources, status: "researching", step: "photos", error: null, usageId: null }).where(and(eq(videos.id, v.id), inArray(videos.status, ["new", "review", "failed", "done"]))).returning(); if (!ok) throw new Stop("running");
  return async () => {
    try { await photos(v.id, script) } catch (e) { console.warn("photos", (e as Error).message) }
    await db.update(videos).set({ script, status: "review", step: "" }).where(and(eq(videos.id, v.id), eq(videos.status, "researching")));
  };
}
