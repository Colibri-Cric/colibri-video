import { z } from "zod";
import { ICONS } from "./icons";

export type Lang = "fr" | "en";
export const KINDS = ["hook", "title", "beats", "number", "people", "map", "point", "quotes", "bars", "trend", "steps", "contacts"] as const;

/* What the AI writes. One flat shape for every scene: both providers follow it reliably. */
const Item = z.object({
  label: z.string().describe("Short text shown for this item"),
  detail: z.string().describe("Optional second line, or empty"),
  value: z.number().describe("Number for bars, trend and people; otherwise 0"),
  unit: z.string().describe("Unit such as %, or a date tag for steps; otherwise empty"),
  icon: z.string().describe("Icon name from the allowed list, or empty"),
  lat: z.number().describe("Latitude for map places, otherwise 0"),
  lon: z.number().describe("Longitude for map places, otherwise 0"),
  cue: z.string().describe("2 to 4 consecutive words copied exactly from this scene's text; the item appears when they are spoken"),
});
export const AiScene = z.object({
  text: z.string().describe("Narration, exactly as spoken and as shown in subtitles. Digits for numbers."),
  kind: z.enum(KINDS),
  headline: z.string(), accent: z.string().describe("Words copied from the headline to colour, or empty"),
  sub: z.string(), note: z.string().describe("Source and year of the figure shown, or empty"),
  value: z.number(), unit: z.string(),
  countries: z.array(z.string()).describe("English country names for map scenes, otherwise empty"),
  items: z.array(Item),
  photos: z.array(z.string()).describe("1 or 2 search queries for real photos on Wikimedia Commons"),
  sources: z.array(z.number()).describe("Numbers of the sources behind this scene, from [S1], [S2]…"),
});
export const AiScript = z.object({
  scenes: z.array(AiScene),
  sensitive: z.boolean().describe("True for violence, abuse, health distress, minors, conflict"),
  pronunciation: z.array(z.object({ word: z.string(), say: z.string() })).describe("Acronyms or foreign names in the narration and how to read them aloud"),
  caption: z.string().describe("Publication text for social networks, 2 to 4 short sentences"),
  hashtags: z.array(z.string()),
});
export type AiScript = z.infer<typeof AiScript>;

export type SceneImage = { id: string; path: string; credit: string; fx: number; fy: number };
export type Scene = Omit<z.infer<typeof AiScene>, "kind"> & { id: string; kind: (typeof KINDS)[number] | "cta"; images: SceneImage[]; warning?: string };
export type Script = Omit<AiScript, "scenes"> & { scenes: Scene[]; contactsChecked?: boolean };
export type Source = { n: number; title: string; url: string };
/* measured on the real voice: length and the time of each spoken word */
export type Timing = { key: string; path: string; dur: number; words: [string, number, number][] };

/* Edits coming from the browser are checked again here */
export const SceneEdit = z.object({
  id: z.string().max(40), text: z.string().trim().min(1).max(900),
  headline: z.string().max(160), sub: z.string().max(260), note: z.string().max(220),
  items: z.array(z.object({ label: z.string().max(160), detail: z.string().max(200), value: z.number().finite() })).max(12),
  value: z.number().finite(),
  images: z.array(z.string().max(60)).max(4),
});
/* how fast the voice reads, in percent. The recording is always made at 100 and stretched afterwards, so a change costs no new voice. */
export const SPEEDS = { slow: 90, normal: 100, fast: 110 } as const;
export const Speed = z.union([z.literal(90), z.literal(100), z.literal(110)]);
export type Speed = z.infer<typeof Speed>;
export const ScriptEdit = z.object({ speed: Speed.optional(), scenes: z.array(SceneEdit).min(1).max(30), caption: z.string().max(3000), hashtags: z.array(z.string().max(60)).max(20), contactsChecked: z.boolean() });

export const CTA: Record<Lang, string> = {
  fr: "Si cette vidéo vous a été utile, suivez-nous, aimez et partagez. Cela nous aide à continuer ce travail.",
  en: "If this video helped you, follow us, like and share. It helps us keep doing this work.",
};
const CUE: Record<Lang, string> = { fr: "suivez-nous", en: "follow us" };

const bare = (x: string) => x.replace(/^www\./, "");
export function normalise(a: AiScript, lang: Lang, sources: number): Script {
  const cut = (s: string, n: number) => s.trim().slice(0, n);
  const scenes: Scene[] = a.scenes.slice(0, 24).filter(s => s.text.trim()).map((s, i) => ({
    ...s, id: `s${i + 1}`, text: cut(s.text.replace(/\s+/g, " "), 900), headline: cut(s.headline, 160), sub: cut(s.sub, 260), note: cut(s.note, 220), unit: cut(s.unit, 12),
    items: s.items.slice(0, 12).map(x => ({ ...x, label: cut(x.label, 160), detail: cut(x.detail, 200), icon: (ICONS as readonly string[]).includes(x.icon) ? x.icon : "" })),
    photos: s.photos.slice(0, s.kind === "map" ? 3 : 2), sources: [...new Set(s.sources)].filter(n => n >= 1 && n <= sources), images: [],
  }));
  if (!scenes.length) throw new Error("empty script");
  scenes.push({ id: "cta", kind: "cta", text: CTA[lang], headline: "", accent: "", sub: "", note: "", value: 0, unit: "", countries: [], photos: [], sources: [], images: [], items: [{ label: "", detail: "", value: 0, unit: "", icon: "", lat: 0, lon: 0, cue: CUE[lang] }] });
  return { ...a, caption: cut(a.caption, 3000), hashtags: a.hashtags.slice(0, 12).map(h => "#" + h.replace(/^#+/, "").replace(/\s+/g, "")).filter(h => h.length > 1), scenes };
}
export const needsContactCheck = (s: Script) => s.scenes.some(x => x.kind === "contacts");
export const sourceName = (s: Source) => { try { return `${s.title.slice(0, 90)}, ${bare(new URL(s.url).hostname)}` } catch { return s.title.slice(0, 110) } };
