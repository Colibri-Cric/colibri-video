import type { Lang, Script } from "./script";

/* Turns the written narration into text the voice can read: figures in words, helplines digit by digit. */
const FR = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const FT = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];
const EN = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const ET = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
function fr99(n: number): string {
  if (n < 20) return FR[n]; const t = Math.floor(n / 10), u = n % 10, odd = t === 7 || t === 9;
  if (odd) return t === 7 && u === 1 ? "soixante et onze" : `${FT[t]}-${FR[10 + u]}`;
  if (!u) return t === 8 ? "quatre-vingts" : FT[t];
  return u === 1 && t < 8 ? `${FT[t]} et un` : `${FT[t]}-${FR[u]}`;
}
function frInt(n: number): string {
  if (n < 100) return fr99(n);
  if (n < 1000) { const h = Math.floor(n / 100), r = n % 100; return (h > 1 ? FR[h] + " " : "") + (h > 1 && !r ? "cents" : "cent") + (r ? " " + fr99(r) : "") }
  for (const [v, w] of [[1e9, "milliard"], [1e6, "million"]] as const) if (n >= v) { const q = Math.floor(n / v), r = n % v; return `${frInt(q)} ${w}${q > 1 ? "s" : ""}${r ? " " + frInt(r) : ""}` }
  const q = Math.floor(n / 1000), r = n % 1000; return (q > 1 ? frInt(q).replace(/cents$/, "cent").replace(/vingts$/, "vingt") + " " : "") + "mille" + (r ? " " + frInt(r) : "");
}
function enInt(n: number): string {
  if (n < 20) return EN[n];
  if (n < 100) return ET[Math.floor(n / 10)] + (n % 10 ? "-" + EN[n % 10] : "");
  if (n < 1000) return EN[Math.floor(n / 100)] + " hundred" + (n % 100 ? " and " + enInt(n % 100) : "");
  for (const [v, w] of [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"]] as const) if (n >= v) { const r = n % v; return `${enInt(Math.floor(n / v))} ${w}${r ? (r < 100 ? " and " : " ") + enInt(r) : ""}` }
  return "";
}
const enYear = (y: number) => y >= 2000 && y < 2010 ? enInt(y) : `${enInt(Math.floor(y / 100))} ${y % 100 === 0 ? "hundred" : y % 100 < 10 ? "oh " + EN[y % 100] : enInt(y % 100)}`;
const digits = (s: string, l: Lang) => [...s.replace(/\D/g, "")].map(d => (l === "fr" ? FR : EN)[+d]).join(", ");
export function numberWords(raw: string, l: Lang, year = false): string {
  const [i, d] = l === "fr" ? raw.replace(/[ .\u00a0\u202f](?=\d{3})/g, "").split(",") : raw.replace(/[,\u00a0\u202f ](?=\d{3})/g, "").split(".");
  const n = Number(i); if (!Number.isSafeInteger(n) || n >= 1e12) return digits(raw, l);
  let w = l === "fr" ? frInt(n) : year ? enYear(n) : enInt(n);
  if (d) w += (l === "fr" ? " virgule " : " point ") + (l === "fr" && d[0] !== "0" ? frInt(Number(d)) : [...d].map(x => (l === "fr" ? FR : EN)[+x]).join(" "));
  return w;
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NUM = { fr: "\\d{1,3}(?:[ \\u00a0\\u202f.]\\d{3})+(?:,\\d+)?|\\d+(?:,\\d+)?", en: "\\d{1,3}(?:[,\\u00a0\\u202f]\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?" };
const ORD: Record<Lang, [RegExp, (n: number, suffix: string) => string]> = {
  fr: [/(?<![\d,.])(\d+)(ers?|res?|èmes?|e)(?![\p{L}])/gu, (n, x) => n === 1 ? (x.startsWith("r") ? "première" : "premier") : ({ 5: "cinquième", 9: "neuvième" } as Record<number, string>)[n] ?? frInt(n).replace(/e$/, "") + "ième"],
  en: [/\b(\d+)(st|nd|rd|th)\b/g, n => { const w = enInt(n), m: Record<string, string> = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" }; const k = w.match(/[a-z]+$/)![0]; return w.slice(0, -k.length) + (m[k] ?? (k.endsWith("y") ? k.slice(0, -1) + "ieth" : k + "th")) }],
};
const UNITS: Record<Lang, [RegExp, string][]> = {
  fr: [[/%/g, " pour cent"], [/\bF ?CFA\b/g, "francs CFA"], [/€/g, " euros"], [/\$/g, " dollars"], [/\bkm²/g, "kilomètres carrés"], [/\bkm\b/g, "kilomètres"], [/°C/g, " degrés"], [/&/g, " et "]],
  en: [[/%/g, " percent"], [/\bF ?CFA\b/g, "CFA francs"], [/€/g, " euros"], [/\$/g, " dollars"], [/\bkm²/g, "square kilometres"], [/\bkm\b/g, "kilometres"], [/°C/g, " degrees"], [/&/g, " and "]],
};
export function spoken(text: string, l: Lang, phones: string[] = [], dict: { word: string; say: string }[] = []): string {
  let s = text.replace(/[\u00a0\u202f]/g, " ").replace(/[«»“”"]/g, "").replace(/’/g, "'").replace(/\s*[–—]\s*/g, ", ");
  for (const { word, say } of dict) if (word.trim() && !/\d/.test(word)) s = s.replace(new RegExp(`(?<![\\p{L}\\d])${esc(word)}(?![\\p{L}\\d])`, "gu"), () => say);
  for (const p of [...phones].filter(p => /\d{2}/.test(p)).sort((a, b) => b.length - a.length)) s = s.replace(new RegExp(`(?<!\\d)${esc(p)}(?!\\d)`, "g"), () => digits(p, l));
  s = s.replace(/([$€])\s?(\d[\d.,]*\d|\d)( (?:million|billion|milliard)s?)?/g, (_, c, n, m) => `${n}${m ?? ""}${c}`);
  s = s.replace(ORD[l][0], (_, n, x) => ORD[l][1](Number(n), x));
  s = s.replace(/(\d)\s?-\s?(?=\d)/g, l === "fr" ? "$1 à " : "$1 to ");
  s = s.replace(new RegExp(NUM[l], "g"), m => numberWords(m, l, l === "en" && /^(1[1-9]|20)\d\d$/.test(m)));
  for (const [r, w] of UNITS[l]) s = s.replace(r, w);
  return s.replace(/\s+/g, " ").replace(/\s([,.])/g, "$1").trim();
}
export const phonesOf = (s: Script) => s.scenes.filter(x => x.kind === "contacts").flatMap(x => x.items.map(i => i.label));

/* Subtitles: short pieces that break at punctuation, never inside a figure */
export function chunks(text: string, max = 32): string[] {
  const glued = text.replace(/\s+/g, " ").trim().replace(/(\d) (?=\d{3}\b|%|€|F ?CFA)/g, "$1\u00a0").replace(/ (?=[?!:;»])/g, "\u00a0").replace(/« /g, "«\u00a0");
  const out: string[] = []; let cur = "";
  for (const w of glued.split(" ")) {
    if (cur && (cur + " " + w).length > max) { out.push(cur); cur = w } else cur = cur ? cur + " " + w : w;
    if (/[.?!…]["»]?$/.test(cur) || (/[,;:]$/.test(cur) && cur.length > max * .55)) { out.push(cur); cur = "" }
  }
  if (cur) { const p = out.at(-1); if (p && cur.length < 6 && !/[.?!]$/.test(p) && (p + " " + cur).length <= max + 6) out[out.length - 1] = p + " " + cur; else out.push(cur) }
  return out;
}
export const weight = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, "").length;
