import "server-only";
import sharp from "sharp";
import { db } from "./db";
import { images } from "./db/app-schema";
import { newId, save } from "./storage";

/* Real photos from Wikimedia Commons, limited to licences that allow reuse with credit. */
export type Found = { title: string; thumb: string; full: string; page: string; author: string; licence: string; w: number; h: number; desc: string };
const UA = { "User-Agent": "ShortVideoStudio/1.0 (internal editorial tool)" };
const OK = /^(cc0|public domain|pd\b|cc by(-sa)? ?\d)/i;
const plain = (h = "") => h.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
const STEPS = [3840, 1920, 1280, 960]; // widths Wikimedia keeps ready
export const searchPhotos = (q: string, limit = 12) => look({ generator: "search", gsrnamespace: "6", gsrlimit: String(Math.min(50, limit * 3)), gsrsearch: `${q.slice(0, 120)} filetype:bitmap` }, limit);
export const photoByTitle = async (t: string) => (await look({ titles: `File:${t.replace(/^File:/i, "").slice(0, 240)}` }, 1))[0];
async function look(what: Record<string, string>, limit: number): Promise<Found[]> {
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  for (const [k, v] of Object.entries({ action: "query", format: "json", ...what, prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "330", iiextmetadatafilter: "Artist|LicenseShortName|ImageDescription" })) u.searchParams.set(k, v);
  type P = { title: string; index?: number; imageinfo?: { url: string; thumburl: string; descriptionurl: string; width: number; height: number; mime: string; extmetadata?: Record<string, { value: string }> }[] };
  type Answer = { error?: { code: string }; query?: { pages: Record<string, P> } }; let j: Answer = {};
  for (let i = 0; ; i++) { // Wikimedia sometimes answers "too busy": wait a little and ask again
    const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(15000) }); j = r.ok ? await r.json() as Answer : { error: { code: String(r.status) } }; if (!j.error) break;
    if (i === 3) throw new Error(`photo search ${j.error.code}`); await new Promise(s => setTimeout(s, 1200 * (i + 1)));
  }
  const pages = Object.values(j.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  return pages.flatMap(p => { const i = p.imageinfo?.[0], m = i?.extmetadata; if (!i || !["image/jpeg", "image/png", "image/webp"].includes(i.mime) || Math.min(i.width, i.height) < 800 || !OK.test(m?.LicenseShortName?.value ?? "")) return [];
    const base = i.thumburl.split("?")[0], w = STEPS.find(s => s < i.width && s <= Math.max(1280, 2205 * i.width / i.height * 1.4)), full = w ? base.replace(/\/\d+px-/, `/${w}px-`) : i.url;
    return [{ title: p.title.replace(/^File:/, ""), thumb: i.thumburl, full, page: i.descriptionurl, author: plain(m?.Artist?.value).slice(0, 60) || "Wikimedia Commons", licence: plain(m?.LicenseShortName?.value), w: i.width, h: i.height, desc: plain(m?.ImageDescription?.value).slice(0, 160) }] }).slice(0, limit);
}
const allowed = (u: string) => { const x = new URL(u); return x.protocol === "https:" && ["upload.wikimedia.org", "thumb.wikimedia.org"].includes(x.hostname) };
export async function fetchImage(u: string): Promise<Buffer> {
  if (!allowed(u)) throw new Error("photo address not allowed");
  for (let i = 0; ; i++) { const r = await fetch(u, { headers: UA, redirect: "error", signal: AbortSignal.timeout(30000) }); if (r.ok) return Buffer.from(await r.arrayBuffer()); if (i > 1 || (r.status !== 429 && r.status < 500)) throw new Error(`photo ${r.status}`); await new Promise(s => setTimeout(s, 1500 * (i + 1))) }
}
/* tall enough for a phone video, re-encoded so no hidden data (place, device) is kept */
export const prepare = (b: Buffer) => sharp(b, { limitInputPixels: 120e6 }).rotate().resize({ width: 3000, height: 2205, fit: "outside", withoutEnlargement: true }).flatten({ background: "#fff" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
export const creditLine = (f: { author: string; licence: string }) => `Photo : ${f.author} / Wikimedia Commons, ${f.licence}`;
export async function addFound(videoId: string, f: Found) {
  const path = await save(`img/${newId()}.jpg`, await prepare(await fetchImage(f.full)), "image/jpeg");
  return (await db.insert(images).values({ videoId, path, credit: creditLine(f), author: f.author, licence: f.licence, pageUrl: f.page }).returning())[0];
}
export async function addUpload(videoId: string, file: Buffer, caption: string, credit: string) {
  const path = await save(`img/${newId()}.jpg`, await prepare(file), "image/jpeg");
  return (await db.insert(images).values({ videoId, path, credit: credit ? `Photo : ${credit}` : "", author: credit, licence: "", caption, uploaded: true }).returning())[0];
}
