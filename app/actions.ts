"use server";
import { after } from "next/server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { auth, requireAdmin, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { brands, images, invites, settings, videos } from "@/lib/db/app-schema";
import { session, user } from "@/lib/db/auth-schema";
import { getSettings } from "@/lib/budget";
import { dropKey, putKey, testKey } from "@/lib/keys";
import { AIS, MODELS, SERVICES } from "@/lib/services";
import { acceptInvite, createUser, makeInvite, noUsers, setupCodeOk } from "@/lib/people";
import { addFound, addUpload, type Found } from "@/lib/photos";
import { ScriptEdit, Speed, type SceneImage } from "@/lib/script";
import { newId, remove, save } from "@/lib/storage";
import { beginScript, deleteAll, deleteFiles, getVideo, saveEdit, startRender, Stop, stopRender } from "@/lib/videos";
import { addVoice, dropVoice, voiceOk } from "@/lib/voices";

type R<X = object> = ({ ok: true } & X) | { ok: false; error: string };
const bad = (e: unknown): { ok: false; error: string } => { if (!(e instanceof Stop)) console.error(e); return { ok: false, error: e instanceof Stop ? e.code : "other" } };
const Color = z.string().regex(/^#[0-9a-f]{6}$/i), Password = z.string().min(10).max(128);

/* ---------- interface language and session ---------- */
export async function setLang(l: string) { (await cookies()).set("ui", l === "en" ? "en" : "fr", { maxAge: 31536000, sameSite: "lax", path: "/" }); revalidatePath("/", "layout") }
export async function signOut() { await auth.api.signOut({ headers: await headers() }); redirect("/login") }
export async function setup(d: { code: string; name: string; email: string; password: string }): Promise<R> {
  const p = z.object({ code: z.string().max(200), name: z.string().trim().min(1).max(80), email: z.email().max(200), password: Password }).safeParse(d);
  if (!p.success || !(await noUsers()) || !setupCodeOk(p.data.code)) return { ok: false, error: "setup" };
  try { await createUser(p.data.email, p.data.name, p.data.password, "admin"); return { ok: true } } catch (e) { return bad(e) }
}
export async function join(token: string, name: string, password: string): Promise<R> {
  if (!Password.safeParse(password).success) return { ok: false, error: "password" };
  try { return await acceptInvite(token.slice(0, 80), name.trim().slice(0, 80), password) ? { ok: true } : { ok: false, error: "invite" } } catch (e) { return bad(e) }
}

/* ---------- create ---------- */
const New = z.object({ domain: z.string().trim().min(1).max(60), title: z.string().trim().min(4).max(240), audience: z.enum(["cameroon", "africa", "diaspora"]), lang: z.enum(["fr", "en"]), voice: z.string().max(30), seconds: z.number().int().min(60).max(150), speed: Speed, brandId: z.string().max(60).nullable(), details: z.string().max(6000) });
export async function createVideo(d: z.input<typeof New>): Promise<R<{ id: string }>> {
  const u = await requireUser(), p = New.safeParse(d); if (!p.success || !await voiceOk(p.data.voice, p.data.lang)) return { ok: false, error: "other" };
  const [v] = await db.insert(videos).values({ ...p.data, userId: u.id, provider: "" }).returning({ id: videos.id }); return { ok: true, id: v.id };
}
export async function startScript(id: string, again?: { title: string; details: string }): Promise<R> {
  const u = await requireUser(), v = await getVideo(id, u); if (!v) return { ok: false, error: "other" };
  if (again && ["new", "failed"].includes(v.status)) { const p = New.pick({ title: true, details: true }).safeParse(again); if (!p.success) return { ok: false, error: "other" }; await db.update(videos).set(p.data).where(eq(videos.id, id)); Object.assign(v, p.data) }
  try { after(await beginScript(v)); return { ok: true } } catch (e) { return bad(e) }
}
const image = (i: typeof images.$inferSelect): SceneImage => ({ id: i.id, path: i.path, credit: i.credit, fx: .5, fy: .42 });
export async function uploadImage(id: string, f: FormData): Promise<R<{ image: SceneImage }>> {
  const u = await requireUser(), v = await getVideo(id, u), file = f.get("file"); if (!v || !(file instanceof File) || file.size > 4e6) return { ok: false, error: "image" };
  if ((await db.select({ n: count() }).from(images).where(and(eq(images.videoId, id), eq(images.uploaded, true))))[0].n >= 40) return { ok: false, error: "image" };
  try { return { ok: true, image: image(await addUpload(id, Buffer.from(await file.arrayBuffer()), String(f.get("caption") ?? "").trim().slice(0, 400), String(f.get("credit") ?? "").trim().slice(0, 80))) } } catch (e) { console.warn("upload refused", (e as Error).message); return { ok: false, error: "image" } }
}

/* ---------- check ---------- */
export async function saveScript(id: string, d: unknown): Promise<R> {
  const u = await requireUser(), v = await getVideo(id, u), p = ScriptEdit.safeParse(d); if (!v || !p.success) return { ok: false, error: "other" };
  try { await saveEdit(v, p.data); return { ok: true } } catch (e) { return bad(e) }
}
const F = z.object({ title: z.string().max(400), thumb: z.string().max(1000), full: z.string().max(1000), page: z.string().max(1000).startsWith("https://commons.wikimedia.org/"), author: z.string().max(100), licence: z.string().max(60), w: z.number(), h: z.number(), desc: z.string().max(400) });
export async function usePhoto(id: string, f: Found): Promise<R<{ image: SceneImage }>> {
  const u = await requireUser(), v = await getVideo(id, u), p = F.safeParse(f); if (!v || !p.success) return { ok: false, error: "image" };
  try { return { ok: true, image: image(await addFound(id, p.data)) } } catch (e) { console.warn("photo refused", (e as Error).message); return { ok: false, error: "image" } }
}
export async function makeVideo(id: string): Promise<R> { const u = await requireUser(); try { await startRender(id, u); return { ok: true } } catch (e) { return bad(e) } }
export async function stopVideo(id: string) { const u = await requireUser(), v = await getVideo(id, u); if (v) await stopRender(v); revalidatePath(`/v/${id}`) }

/* ---------- finished videos ---------- */
export async function deleteFile(id: string) { const u = await requireUser(), v = await getVideo(id, u); if (v?.videoPath) await deleteFiles(v); revalidatePath(`/v/${id}`); redirect(`/v/${id}`) }
export async function deleteVideo(id: string) { const u = await requireUser(), v = await getVideo(id, u); if (v) await deleteAll(v); revalidatePath("/videos"); redirect("/videos") }

/* ---------- brands ---------- */
/* the most present vivid colour of the logo */
async function mainColour(b: Buffer): Promise<string | null> {
  const { data } = await sharp(b).resize(72, 72, { fit: "inside" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), bins = new Map<number, [number, number, number, number]>();
  for (let i = 0; i < data.length; i += 4) { const [r, g, l, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]], mx = Math.max(r, g, l), mn = Math.min(r, g, l); if (a < 160 || mx - mn < 40 || mx < 50) continue; const k = (r >> 5) << 6 | (g >> 5) << 3 | l >> 5, w = (mx - mn) / 255, x = bins.get(k) ?? [0, 0, 0, 0]; bins.set(k, [x[0] + r * w, x[1] + g * w, x[2] + l * w, x[3] + w]) }
  const top = [...bins.values()].sort((a, b) => b[3] - a[3])[0]; return top ? "#" + top.slice(0, 3).map(c => Math.round(c / top[3]).toString(16).padStart(2, "0")).join("") : null;
}
export async function saveBrand(f: FormData): Promise<R<{ id: string; color: string }>> {
  const u = await requireUser(), id = String(f.get("id") ?? ""), name = String(f.get("name") ?? "").trim().slice(0, 60), file = f.get("logo"), given = Color.safeParse(f.get("color")); if (!name) return { ok: false, error: "other" };
  try {
    let logoPath: string | undefined, color = given.success ? given.data : undefined;
    if (file instanceof File && file.size) { if (file.size > 4e6) return { ok: false, error: "image" }; let png: Buffer; try { png = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60e6 }).trim().resize({ width: 900, height: 300, fit: "inside", withoutEnlargement: true }).png().toBuffer() } catch { return { ok: false, error: "image" } } logoPath = await save(`logo/${newId()}.png`, png, "image/png"); if (!color) color = await mainColour(png) ?? undefined }
    color ??= "#1f6feb";
    if (id) { const [o] = await db.select().from(brands).where(eq(brands.id, id)); if (!o) return { ok: false, error: "other" }; await db.update(brands).set({ name, color, ...(logoPath ? { logoPath } : {}) }).where(eq(brands.id, id)); if (logoPath) await remove([o.logoPath]); revalidatePath("/brands"); return { ok: true, id, color } }
    const [b] = await db.insert(brands).values({ name, color, logoPath, createdBy: u.id }).returning(); revalidatePath("/brands"); return { ok: true, id: b.id, color };
  } catch (e) { return bad(e) }
}
export async function deleteBrand(id: string) { await requireUser(); const [b] = await db.delete(brands).where(eq(brands.id, id)).returning(); if (b) await remove([b.logoPath]); revalidatePath("/brands") }

/* ---------- voices, administrators only ---------- */
const NewVoice = z.object({ name: z.string().trim().min(2).max(40), woman: z.boolean(), fr: z.string().trim().min(2).max(40), en: z.string().trim().min(2).max(40), langs: z.array(z.enum(["fr", "en"])).min(1).max(2), text: z.string().trim().min(40).max(900), agreed: z.literal(true) });
export async function saveVoice(f: FormData): Promise<R> {
  const u = await requireAdmin(), g = (k: string) => String(f.get(k) ?? ""), p = NewVoice.safeParse({ name: g("name"), woman: g("woman") === "1", fr: g("place"), en: g("placeEn") || g("place"), langs: f.getAll("langs"), text: g("text"), agreed: g("agreed") === "on" }), file = f.get("wav");
  if (!p.success || !(file instanceof File)) return { ok: false, error: "other" };
  const b = Buffer.from(await file.arrayBuffer()), sec = (b.length - 44) / 48000; if (b.toString("latin1", 0, 4) !== "RIFF" || b.toString("latin1", 8, 12) !== "WAVE" || b.readUInt32LE(24) !== 24000 || sec < 8 || sec > 30.5) return { ok: false, error: "sound" };
  try { const { name, woman, fr, en, langs, text } = p.data; await addVoice({ name, woman, fr, en, langs, text, wav: b, by: u.id }); revalidatePath("/", "layout"); return { ok: true } } catch (e) { return bad(e) }
}
export async function deleteVoice(id: string): Promise<R> { await requireAdmin(); try { const ok = await dropVoice(id); revalidatePath("/", "layout"); return ok ? { ok } : { ok: false, error: "lastvoice" } } catch (e) { return bad(e) } }

/* ---------- team, administrators only ---------- */
export async function invite(email: string, name: string, role: string, teamKeys: boolean): Promise<R<{ link: string }>> {
  await requireAdmin(); const p = z.email().max(200).safeParse(email.trim()); if (!p.success) return { ok: false, error: "email" };
  return { ok: true, link: await makeInvite(p.data, name.trim().slice(0, 80), role === "admin" ? "admin" : "member", teamKeys === true) };
}
export async function updatePerson(id: string, d: { name?: string; role?: string; limitDollars?: number | null; disabled?: boolean; teamKeys?: boolean }): Promise<R> {
  const me = await requireAdmin(); if (id === me.id && (d.disabled || d.role === "member")) return { ok: false, error: "self" }; // never lock the last door from inside
  const set: Partial<typeof user.$inferInsert> = {}; if (typeof d.name === "string" && d.name.trim()) set.name = d.name.trim().slice(0, 80); if (d.role) set.role = d.role === "admin" ? "admin" : "member"; if (d.disabled !== undefined) set.disabled = !!d.disabled; if (d.teamKeys !== undefined) set.teamKeys = d.teamKeys === true;
  if (d.limitDollars !== undefined) set.limitCents = d.limitDollars === null || !Number.isFinite(d.limitDollars) ? null : Math.max(0, Math.min(1e5, Math.round(d.limitDollars * 100)));
  if (Object.keys(set).length) await db.update(user).set(set).where(eq(user.id, id)); if (d.disabled) await db.delete(session).where(eq(session.userId, id)); revalidatePath("/", "layout"); return { ok: true };
}
export async function cancelInvite(id: string) { await requireAdmin(); await db.delete(invites).where(and(eq(invites.id, id), isNull(invites.usedAt))); revalidatePath("/admin", "layout") }
export async function saveSettings(d: { provider: string; gemini: number; deepseek: number; mistral: number; anthropic: number; openai: number; runpod: number; keepDays: number }): Promise<R> {
  await requireAdmin(); const n = z.number().finite().min(0).max(1000), p = z.object({ provider: z.enum(AIS), gemini: n, deepseek: n, mistral: n, anthropic: n, openai: n, runpod: n, keepDays: z.number().int().min(1).max(90) }).safeParse(d); if (!p.success) return { ok: false, error: "other" };
  await getSettings(); const c = (x: number) => Math.round(x * 100), x = p.data; await db.update(settings).set({ provider: x.provider, geminiCents: c(x.gemini), deepseekCents: c(x.deepseek), mistralCents: c(x.mistral), anthropicCents: c(x.anthropic), openaiCents: c(x.openai), runpodCents: c(x.runpod), keepDays: x.keepDays }); revalidatePath("/", "layout"); return { ok: true };
}

/* ---------- AI keys: each person's own, or the team's for administrators ---------- */
export async function saveKey(d: { service: string; key: string; free: boolean; team: boolean }): Promise<R> {
  const u = d?.team ? await requireAdmin() : await requireUser(), p = z.object({ service: z.enum(SERVICES), key: z.string().trim().regex(/^[\x21-\x7e]{12,400}$/), free: z.boolean(), team: z.boolean() }).safeParse(d); if (!p.success) return { ok: false, error: "keybad" };
  const x = p.data, r = await testKey(x.service, x.key); if (r !== "ok") return { ok: false, error: r === "refused" ? "keybad" : "keyoffline" };
  try { await putKey(x.team ? null : u.id, x.service, x.key, x.service === "gemini" && x.free) } catch (e) { return bad(e) } revalidatePath("/", "layout"); return { ok: true };
}
export async function removeKey(service: string, team: boolean) { const u = team ? await requireAdmin() : await requireUser(), p = z.enum(SERVICES).safeParse(service); if (p.success) await dropKey(team ? null : u.id, p.data); revalidatePath("/", "layout") }
export async function pickAi(a: string): Promise<R> { const u = await requireUser(), p = z.enum(AIS).safeParse(a); await db.update(user).set({ aiChoice: p.success ? p.data : null }).where(eq(user.id, u.id)); revalidatePath("/", "layout"); return { ok: true } }
export async function pickModel(a: string, model: string): Promise<R> {
  const u = await requireUser(), p = z.enum(AIS).safeParse(a); if (!p.success || !MODELS[p.data].some(m => m.id === model)) return { ok: false, error: "other" };
  await db.update(user).set({ aiModels: sql`${user.aiModels} || ${JSON.stringify({ [p.data]: model })}::jsonb` }).where(eq(user.id, u.id)); revalidatePath("/", "layout"); return { ok: true };
}
/* ---------- appearance ---------- */
export async function tourSeen() { const u = await requireUser(); await db.update(user).set({ tourAt: new Date() }).where(eq(user.id, u.id)); revalidatePath("/") }
export async function setTheme(x: string) { const c = await cookies(); if (x === "dark" || x === "light") c.set("theme", x, { maxAge: 31536000, sameSite: "lax", path: "/" }); else c.delete("theme"); revalidatePath("/", "layout") }
