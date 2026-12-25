import type { Lang, Scene, Script, Source, Timing } from "./script";
import { sourceName } from "./script";
import { chunks, phonesOf, spoken, weight } from "./speech";

/* From the approved script to the instructions of the video engine (public/engine/engine.js). */
export type Part = { id: string; say: string; key: string; caps: [string, number, number][]; cues: (number | null)[] };
const RATE = 14.2; // letters read per second in the pilot voice; only used before the real voice exists
const GAP = .42, LAST = 3.4;

export function parts(script: Script, lang: Lang, voice: string): Part[] {
  const phones = phonesOf(script);
  return script.scenes.map(s => {
    const c = chunks(s.text), say = c.map(x => spoken(x, lang, phones, script.pronunciation)), w = say.map(x => Math.max(1, weight(x))), total = w.reduce((a, b) => a + b, 0);
    let acc = 0; const caps = c.map((x, i) => [x, acc / total, (acc += w[i]) / total] as [string, number, number]);
    /* where in the scene each item appears */
    const flat = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), all = flat(s.text); let from = 0;
    const found = s.items.map(it => { const q = flat(it.cue || ""), k = q ? all.indexOf(q, from) : -1; if (k < 0) return null; from = k; let n = 0; for (const [x, a, b] of caps) { const l = flat(x).length; if (k < n + l) return a + (b - a) * (k - n) / l; n += l } return null });
    const cues = found.map((f, i) => { if (f !== null) return f; if (s.kind === "people" || s.kind === "number") return null; const n = found.length, prev = found.slice(0, i).filter(x => x !== null).at(-1) ?? 0; return Math.max(prev as number, .08 + .75 * i / n) });
    const text = say.join(" "); return { id: s.id, say: text, key: `${voice}|${lang}|${text}`, caps, cues };
  });
}
export const pause = (s: Scene) => ["hook", "map", "bars", "contacts"].includes(s.kind) ? .55 : GAP;

/* time of a point (0 to 1) of the scene, using the real words when we have them */
export function locate(f: number, dur: number, words?: Timing["words"]): number {
  if (!words?.length) return f * dur;
  const n = words.map(w => weight(w[0])), tot = n.reduce((a, b) => a + b, 0); let x = f * tot, i = 0;
  while (i < n.length - 1 && x >= n[i]) { x -= n[i]; i++ }
  return words[i][1] + (words[i][2] - words[i][1]) * Math.min(1, n[i] ? x / n[i] : 0);
}
type Img = { id: string; path: string; credit: string; fx: number; fy: number };
export function buildDoc(o: { script: Script; lang: Lang; voice: string; sources: Source[]; brand: { name: string; color: string; logo: string }; timing: Record<string, Timing>; url: (p: string) => string; authors: string; speed?: number }) {
  const P = parts(o.script, o.lang, o.voice), scenes: Record<string, unknown>[] = [], caps: [number, number, string][] = []; let t = .25, real = true; const k = (o.speed ?? 100) / 100;
  const starts: number[] = [], durs: number[] = [];
  o.script.scenes.forEach((s, i) => { const m = o.timing[s.id], ok = m && m.key === P[i].key; if (!ok) real = false; const d = (ok ? m.dur : Math.max(1.2, weight(P[i].say) / RATE + .12 * P[i].caps.length)) / k; starts.push(t); durs.push(d); t += d + pause(s) });
  const end = t + LAST;
  o.script.scenes.forEach((s, i) => {
    const p = P[i], m = o.timing[s.id], W = m && m.key === p.key ? m.words.map(([w, a, b]) => [w, a / k, b / k] as [string, number, number]) : undefined, at = (f: number) => +(starts[i] + locate(f, durs[i], W)).toFixed(3);
    p.caps.forEach(([x, a], k) => caps.push([at(a), k + 1 < p.caps.length ? at(p.caps[k + 1][1]) : +(starts[i] + durs[i] + .15).toFixed(3), x]));
    scenes.push({ kind: s.kind, s: i ? +(starts[i] - .15).toFixed(3) : 0, e: +((i + 1 < starts.length ? starts[i + 1] - .15 : starts[i] + durs[i] + .25)).toFixed(3), headline: s.headline, accent: s.accent, sub: s.sub, note: s.note, value: s.value, unit: s.unit, countries: s.countries,
      items: s.items.map((x, k) => ({ label: x.label, detail: x.detail, value: x.value, unit: x.unit, icon: x.icon, lat: x.lat, lon: x.lon, ...(p.cues[k] === null ? {} : { t: at(p.cues[k]!) }) })),
      images: s.images.map((x: Img) => ({ url: o.url(x.path), credit: x.credit, fx: x.fx, fy: x.fy })) });
  });
  const fr = o.lang === "fr", used = new Set(o.script.scenes.flatMap(s => s.sources)), list = o.sources.filter(s => used.has(s.n));
  scenes.push({ kind: "credits", s: scenes.at(-1)!.e, e: end + 1, items: (list.length ? list : o.sources).slice(0, 7).map(s => ({ label: sourceName(s) })), sub: o.authors, note: fr ? "Voix générée par intelligence artificielle." : "Voice generated with artificial intelligence." });
  return { doc: { lang: o.lang, brand: o.brand, end: +end.toFixed(3), caps, scenes }, starts, durs, real, parts: P };
}
export type Doc = ReturnType<typeof buildDoc>["doc"];
