import "server-only";
import { after } from "next/server";
import { McpServer } from "@modelcontextprotocol/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { CHECK, FORMAT, RESEARCH } from "./ai/prompts";
import type { User } from "./auth";
import { db } from "./db";
import { brands, videos } from "./db/app-schema";
import { APP_URL } from "./env";
import { addFound, photoByTitle, searchPhotos } from "./photos";
import { AiScene, AiScript, KINDS, normalise, SPEEDS, type Script } from "./script";
import { beginDraft, getVideo, listVideos, Stop } from "./videos";
import { listVoices, voiceOk } from "./voices";

/* Lets a team member prepare scripts from their own Claude subscription. It only writes drafts:
   checking them, making the video and deleting stay in the app, with a person. */
const s = () => z.string().default(""), n = () => z.number().default(0);
const Item = AiScene.shape.items.element.extend({ label: s(), detail: s(), value: n(), unit: s(), icon: s(), lat: n(), lon: n(), cue: s() });
const Draft = AiScript.extend({
  scenes: z.array(AiScene.extend({ kind: z.enum(KINDS), headline: s(), accent: s(), sub: s(), note: s(), value: n(), unit: s(), countries: z.array(z.string()).default([]), items: z.array(Item).default([]), photos: z.array(z.string()).default([]).describe("Exact file titles returned by search_photos, or 2 to 4 word searches"), sources: z.array(z.number()).default([]).describe("Positions in the sources list, starting at 1") })).min(3).max(24),
  pronunciation: AiScript.shape.pronunciation.default([]),
});
const Sources = z.array(z.object({ title: z.string().max(300), url: z.url({ protocol: /^https?$/ }).max(1000) })).min(1).max(40);
const text = (x: unknown) => ({ content: [{ type: "text" as const, text: typeof x === "string" ? x : JSON.stringify(x) }] });
const oops = (x: string) => ({ ...text(x), isError: true });
const MIN = 60, MAX = 150, Pace = z.enum(["slow", "normal", "fast"]).default("normal").describe("Voice speed: slow is 10% slower, fast is 10% faster");
const ASK = "If the person has not given the title or angle, domain, audience, language, voice, voice speed, length or brand, ask for everything missing in ONE short message before any research, with a suggestion for each (90 seconds and normal speed by default; voices and brands come from list_voices_and_brands). If they tell you to choose, choose and say what you chose. Do not ask again for what they already gave.";

async function addPhotos(id: string, script: Script) {
  const taken = new Set<string>();
  for (const sc of script.scenes) { const max = sc.kind === "map" ? 3 : ["beats", "steps", "cta"].includes(sc.kind) ? 0 : 1; for (const q of sc.photos.slice(0, max)) try {
    const f = /\.(jpe?g|png|webp)$/i.test(q) ? await photoByTitle(q) : (await searchPhotos(q, 6)).find(x => !taken.has(x.page)); if (!f || taken.has(f.page)) continue; taken.add(f.page); const im = await addFound(id, f); sc.images.push({ id: im.id, path: im.path, credit: im.credit, fx: .5, fy: .42 });
  } catch (e) { console.warn("photo skipped", (e as Error).message) } if (sc.kind === "map" && sc.images.length < sc.items.length) sc.images = [] }
  const cta = script.scenes.at(-1)!, any = script.scenes.find(x => x.kind !== "map" && x.images.length)?.images[0]; if (cta.kind === "cta" && any) cta.images = [any];
}
export function mcpServer(u: User) {
  const m = new McpServer({ name: "colibri-video", version: "1.0.0" }, { instructions: "Prepare sourced scripts for short vertical explainer videos. If the person has not given the title or angle, domain, audience, language, voice, voice speed, length or brand, ask for everything missing in ONE short message before any research, with a suggestion for each (90 seconds and normal speed by default; voices and brands come from list_voices_and_brands). If they tell you to choose, choose and say what you chose. Do not ask again for what they already gave. Then call get_instructions. Scripts are saved as drafts; a person checks them in the app and creates the video there." });
  const save = async (v: typeof videos.$inferSelect, d: z.infer<typeof Draft>, sources: z.infer<typeof Sources>) => {
    const script = normalise(d, v.lang as "fr" | "en", sources.length), done = await beginDraft(v, script, sources.map((x, i) => ({ n: i + 1, ...x })), addPhotos); after(done);
    return text(`Draft saved. Photos are being added. The person must check it here and create the video: ${APP_URL}/v/${v.id}`);
  };
  const guard = async (f: () => Promise<ReturnType<typeof text>>) => { try { return await f() } catch (e) { if (!(e instanceof Stop)) console.error("mcp", (e as Error).message); return oops(e instanceof Stop && e.code === "running" ? "This video is being prepared right now. Try again in a minute." : "This could not be saved. Check the script and try again.") } };

  m.registerTool("get_instructions", { title: "How to write a script", description: "Rules for research, narration, scenes and checking. Read this before writing a script.", inputSchema: z.object({ language: z.enum(["fr", "en"]), seconds: z.number().int().min(MIN).max(MAX), speed: Pace }), annotations: { readOnlyHint: true } }, async a => text(`# Before you start\n${ASK}\n\n# Research\n${RESEARCH}\n\n${FORMAT({ lang: a.language, seconds: a.seconds, speed: SPEEDS[a.speed] })}\n\n# Before saving\n${CHECK}\nIf something is unsupported, correct it before you save.`));
  m.registerTool("list_voices_and_brands", { title: "Voices and brands", description: "Voices allowed for each language and the saved brands.", inputSchema: z.object({}), annotations: { readOnlyHint: true } }, async () => text({ voices: (await listVoices()).map(v => ({ id: v.id, name: v.name, gender: v.woman ? "woman" : "man", accent: v.en, languages: v.langs })), brands: [{ id: null, name: "Colibri & Co (default)" }, ...await db.select({ id: brands.id, name: brands.name }).from(brands).orderBy(asc(brands.name))] }));
  m.registerTool("search_photos", { title: "Search real photos", description: "Real photos from Wikimedia Commons that may be reused with credit. Put the chosen titles in the photos field of a scene.", inputSchema: z.object({ query: z.string().min(2).max(120) }), annotations: { readOnlyHint: true, openWorldHint: true } }, async a => text((await searchPhotos(a.query, 10).catch(() => [])).map(f => ({ title: f.title, description: f.desc, page: f.page, size: `${f.w}x${f.h}` }))));
  m.registerTool("create_draft", { title: "Save a script as a draft", description: "Saves a new script. It does not make the video: a person checks the draft in the app first. Use the choices the person made; ask for the missing ones before writing.", inputSchema: z.object({ title: z.string().min(4).max(240), domain: z.string().min(2).max(60), audience: z.enum(["cameroon", "africa", "diaspora"]), language: z.enum(["fr", "en"]), voice: z.string().describe("Voice id from list_voices_and_brands"), seconds: z.number().int().min(MIN).max(MAX), speed: Pace, brand_id: z.string().nullable().default(null), script: Draft, sources: Sources }), annotations: { readOnlyHint: false, destructiveHint: false } }, a => guard(async () => {
    if (!await voiceOk(a.voice, a.language)) return oops("This voice is not available in this language. Use list_voices_and_brands.");
    if (a.brand_id && !(await db.select({ id: brands.id }).from(brands).where(eq(brands.id, a.brand_id))).length) return oops("Unknown brand. Use list_voices_and_brands.");
    const [v] = await db.insert(videos).values({ userId: u.id, title: a.title, domain: a.domain, audience: a.audience, lang: a.language, voice: a.voice, seconds: a.seconds, speed: SPEEDS[a.speed], brandId: a.brand_id, provider: "mcp" }).returning(); return save(v, a.script, a.sources);
  }));
  m.registerTool("update_draft", { title: "Replace the script of a draft", description: "Replaces the whole script of one of your drafts, its photos included.", inputSchema: z.object({ id: z.string().max(60), script: Draft, sources: Sources }), annotations: { readOnlyHint: false, destructiveHint: true } }, a => guard(async () => { const v = await getVideo(a.id, { id: u.id, role: "member" }); return v ? save(v, a.script, a.sources) : oops("Draft not found.") }));
  m.registerTool("get_videos", { title: "See my videos", description: "Your latest videos and their state, or one video with its script when an id is given.", inputSchema: z.object({ id: z.string().max(60).optional() }), annotations: { readOnlyHint: true } }, async a => {
    if (a.id) { const v = await getVideo(a.id, { id: u.id, role: "member" }); return v ? text({ id: v.id, title: v.title, status: v.status, language: v.lang, seconds: v.seconds, speed: v.speed, script: v.script && { ...v.script, scenes: v.script.scenes.filter(x => x.kind !== "cta").map(x => ({ ...x, images: undefined })) }, sources: v.sources, link: `${APP_URL}/v/${v.id}` }) : oops("Video not found.") }
    return text((await listVideos({ id: u.id, role: "member" })).slice(0, 20).map(v => ({ id: v.id, title: v.title, status: v.status, link: `${APP_URL}/v/${v.id}` })));
  });
  return m;
}
