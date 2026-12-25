import "server-only";
import { z } from "zod";
import { anthropic } from "./anthropic";
import { openai } from "./openai";
import { chat } from "./chat";
import type { Choice } from "../keys";
import type { Meter, Provider } from "./types";
import * as P from "./prompts";
import { AiScript, normalise, type Scene, type Script, type Source } from "../script";
import { addFound, fetchImage, searchPhotos, type Found } from "../photos";

export const provider = (c: Choice): Provider => c.name === "openai" ? openai(c.key, c.model) : c.name === "anthropic" ? anthropic(c.key, c.model) : chat(c);

export async function writeScript(who: Choice, b: P.Brief, m: Meter, step: (s: string) => Promise<void>): Promise<{ script: Script; sources: Source[] }> {
  const ai = provider(who);
  await step("research");
  const r = await ai.research({ system: P.RESEARCH, prompt: P.researchPrompt(b), searches: 6, country: P.AUDIENCE[b.audience]?.country }, m);
  if (r.notes.length < 300 || (!r.sources.length && !b.details)) throw new Error("no sources");
  await step("writing");
  const raw = await ai.json({ tier: "quality", system: P.WRITE, prompt: P.writePrompt(b, r.notes, r.sources), schema: AiScript, name: "script", maxTokens: 20000 }, m);
  const script = normalise(raw, b.lang, r.sources.length), sources = r.sources.map((s, i) => ({ n: i + 1, ...s }));
  await step("checking");
  const seen = `${r.notes}\n${b.details}`.replace(/\D+/g, " ");
  const { issues } = await ai.json({ tier: "quality", system: P.CHECK, prompt: P.checkPrompt(b.lang, r.notes + (b.details ? `\n\nFrom the team: ${b.details}` : ""), script.scenes.filter(s => s.kind !== "cta").map(s => ({ id: s.id, text: s.text, headline: s.headline, sub: s.sub, note: s.note, value: s.value, unit: s.unit, items: s.items.map(i => [i.label, i.detail, i.value]) }))), schema: z.object({ issues: z.array(z.object({ id: z.string(), problem: z.string() })) }), name: "check", maxTokens: 6000 }, m);
  for (const i of issues) { const s = script.scenes.find(x => x.id === i.id); if (s) s.warning = [s.warning, i.problem.slice(0, 300)].filter(Boolean).join(" ") }
  /* a helpline that is not in the notes is removed, whatever the AI says */
  for (const s of script.scenes) if (s.kind === "contacts") s.items = s.items.filter(i => { const d = i.label.replace(/\D/g, ""); return d.length > 1 && (` ${seen} `.includes(` ${d} `) || seen.replace(/ /g, "").includes(d) && d.length > 5) });
  script.scenes = script.scenes.filter(s => s.kind !== "contacts" || s.items.length);
  return { script, sources };
}

const Pick = z.object({ choices: z.array(z.object({ image: z.number(), fx: z.number(), fy: z.number() })) });
const wanted = (s: Scene) => s.kind === "map" ? (s.items.length <= 3 ? Math.min(s.photos.length, s.items.length) : 0) : s.kind === "beats" || s.kind === "steps" ? 0 : s.text.length > 110 ? 2 : 1;
/* finds real photos for every scene; a scene without a good one keeps a plain background */
export async function illustrate(who: Choice, videoId: string, script: Script, m: Meter) {
  const ai = provider(who), taken = new Set<string>();
  const choose = async (s: Scene, queries: string[], n: number) => {
    const lists = await Promise.all(queries.map(q => searchPhotos(q, 7).catch(() => [] as Found[])));
    const c = [...new Map(lists.flat().filter(f => !taken.has(f.page)).map(f => [f.page, f])).values()].slice(0, 10); if (!c.length) return;
    const th = (await Promise.all(c.map(async f => ({ f, jpeg: await fetchImage(f.thumb).catch(() => null) })))).filter((x): x is { f: Found; jpeg: Buffer } => !!x.jpeg); if (!th.length) return;
    const r = await ai.json({ tier: "fast", system: P.PICK, prompt: `Scene: ${s.text}\nLooking for: ${queries.join(" / ")}\nSensitive subject: ${script.sensitive ? "yes" : "no"}\nChoose up to ${n} different images, best first.`, schema: Pick, name: "pick", maxTokens: 3000, images: th.map((x, i) => ({ label: `Image ${i + 1}: ${x.f.title}. ${x.f.desc}`, jpeg: x.jpeg })) }, m);
    for (const k of r.choices.slice(0, n)) { const x = th[Math.round(k.image) - 1]; if (!x || taken.has(x.f.page)) continue; taken.add(x.f.page); try { const im = await addFound(videoId, x.f); s.images.push({ id: im.id, path: im.path, credit: im.credit, fx: Math.min(1, Math.max(0, k.fx)), fy: Math.min(1, Math.max(0, k.fy)) }) } catch (e) { console.warn("photo skipped", (e as Error).message) } }
  };
  const jobs = script.scenes.filter(s => wanted(s) && !s.images.length && s.kind !== "cta").map(s => async () => {
    if (s.kind === "map") { for (const q of s.photos.slice(0, wanted(s))) await choose(s, [q], 1); if (s.images.length < s.items.length) s.images = []; } else await choose(s, s.photos, wanted(s));
  });
  /* three at a time: gentle with Wikimedia */
  let i = 0; await Promise.all([0, 1, 2].map(async () => { while (i < jobs.length) await jobs[i++]().catch(e => console.warn("scene without photo", (e as Error).message)) }));
  const cta = script.scenes.find(s => s.kind === "cta"), last = script.scenes.flatMap(s => s.kind === "map" ? [] : s.images)[0]; if (cta && last) cta.images = [last];
}

const Match = z.object({ matches: z.array(z.object({ image: z.number(), scene: z.string(), fx: z.number(), fy: z.number() })) });
/* the team's own pictures come first: each one goes to the scene it illustrates best */
export async function matchUploads(who: Choice, script: Script, mine: { id: string; path: string; credit: string; caption: string }[], m: Meter) {
  const { open } = await import("../storage"), sharp = (await import("sharp")).default;
  const pics = await Promise.all(mine.slice(0, 8).map(async r => { const f = await open(r.path); return { r, jpeg: f ? await sharp(Buffer.from(await new Response(f.stream as BodyInit).arrayBuffer())).resize(420).jpeg({ quality: 75 }).toBuffer() : null } }));
  const ok = pics.flatMap(p => p.jpeg ? [{ r: p.r, jpeg: p.jpeg as Buffer }] : []); if (!ok.length) return;
  const can = script.scenes.filter(s => !["beats", "steps", "map", "cta"].includes(s.kind));
  const r = await provider(who).json({ tier: "fast", system: "You place the team's own pictures in a video script. Give every picture to the scene it illustrates best, using what it shows and its description. At most two pictures per scene. fx and fy are the point to keep in the centre when cropping to a tall phone frame, from 0 (left, top) to 1 (right, bottom).", prompt: `Scenes:\n${can.map(s => `${s.id}: ${s.text}`).join("\n")}`, schema: Match, name: "match", maxTokens: 3000, images: ok.map((p, i) => ({ label: `Image ${i + 1}: ${p.r.caption || "no description"}`, jpeg: p.jpeg })) }, m);
  const placed = new Set<string>();
  for (const x of r.matches) { const p = ok[Math.round(x.image) - 1], s = can.find(c => c.id === x.scene); if (!p || !s || placed.has(p.r.id) || s.images.length > 1) continue; placed.add(p.r.id); s.images.push({ id: p.r.id, path: p.r.path, credit: p.r.credit, fx: Math.min(1, Math.max(0, x.fx)), fy: Math.min(1, Math.max(0, x.fy)) }) }
}
