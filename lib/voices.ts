import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "./db";
import { voiceFiles, voices } from "./db/app-schema";
import type { Lang } from "./script";
import { open, remove, save } from "./storage";
export type Voice = Pick<typeof voices.$inferSelect, "id" | "name" | "woman" | "fr" | "en" | "langs" | "ext">;
export const listVoices = (): Promise<Voice[]> => db.select({ id: voices.id, name: voices.name, woman: voices.woman, fr: voices.fr, en: voices.en, langs: voices.langs, ext: voices.ext }).from(voices).orderBy(asc(voices.rank), asc(voices.name));
const one = async (id: string) => (await db.select().from(voices).where(eq(voices.id, id)))[0];
export const voiceOk = async (id: string, l: Lang) => !!(await one(id))?.langs.includes(l);
export const voiceCredit = async (id: string) => (await one(id))?.credit;
export const voicePaths = (v: Pick<Voice, "id" | "langs" | "ext">) => [`ref/${v.id}.wav`, `ref/${v.id}.txt`, ...v.langs.map(l => `sample/${v.id}-${l}.${v.ext}`)];
/* copies into the database the recordings that are only in the private storage */
export async function backupVoices() {
  const have = new Set((await db.select({ path: voiceFiles.path }).from(voiceFiles)).map(x => x.path)); let n = 0;
  for (const v of await listVoices()) for (const path of voicePaths(v)) if (!have.has(path)) try {
    const f = await open(path); if (!f) { console.warn("voice file missing", path); continue }
    const data = Buffer.isBuffer(f.stream) ? f.stream : Buffer.from(await new Response(f.stream).arrayBuffer());
    await db.insert(voiceFiles).values({ voiceId: v.id, path, data }).onConflictDoNothing(); n++;
  } catch (e) { console.error("voice backup", path, (e as Error).message) }
  return n;
}
/* id = letters only, as the video worker expects */
export async function addVoice(d: Omit<Voice, "id" | "ext"> & { text: string; wav: Buffer; by: string }) {
  const base = d.name.normalize("NFD").toLowerCase().replace(/[^a-z]/g, "").slice(0, 12).padEnd(2, "x"), id = base + Array.from(crypto.getRandomValues(new Uint8Array(5)), n => String.fromCharCode(97 + n % 26)).join("");
  const v = { id, name: d.name, woman: d.woman, fr: d.fr, en: d.en, langs: d.langs, ext: "wav" }, files: [string, Buffer, string][] = [[`ref/${id}.wav`, d.wav, "audio/wav"], [`ref/${id}.txt`, Buffer.from(d.text, "utf8"), "text/plain"], ...d.langs.map(l => [`sample/${id}-${l}.wav`, d.wav, "audio/wav"] as [string, Buffer, string])];
  try {
    await Promise.all(files.map(([p, b, type]) => save(p, b, type)));
    await db.transaction(async tx => { await tx.insert(voices).values({ ...v, addedBy: d.by }); await tx.insert(voiceFiles).values(files.map(([path, data]) => ({ voiceId: id, path, data }))) });
  } catch (e) { await remove(files.map(f => f[0])).catch(() => {}); throw e }
}
/* the recordings go too, in the storage and in the database */
export async function dropVoice(id: string) {
  const v = await one(id); if (!v) return true; if ((await listVoices()).filter(x => x.id !== id && x.langs.includes("fr")).length < 1) return false;
  await remove(voicePaths(v)); await db.delete(voices).where(eq(voices.id, id)); return true;
}
