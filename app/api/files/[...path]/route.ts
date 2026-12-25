import { eq } from "drizzle-orm";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { videos } from "@/lib/db/app-schema";
import { checkSig, link, open, safePath, save, useBlob } from "@/lib/storage";

const TYPE: Record<string, string> = { jpg: "image/jpeg", png: "image/png", mp4: "video/mp4", flac: "audio/flac", mp3: "audio/mpeg", wav: "audio/wav" };
type C = RouteContext<"/api/files/[...path]">;
const no = (s = 404) => new Response(null, { status: s });
/* Photos, logos and voice samples: any signed-in team member. Finished videos: their owner or an administrator. */
export async function GET(req: Request, c: C) {
  const p = (await c.params).path.join("/"), u = new URL(req.url); try { safePath(p) } catch { return no() }
  const signed = !useBlob && u.searchParams.has("sig") && checkSig("get", p, u);
  if (!signed) {
    const me = await currentUser(); if (!me) return no(401);
    if (!/^(img|logo|sample)\//.test(p)) {
      const [v] = await db.select().from(videos).where(eq(videos.videoPath, p)); if (!v || (v.userId !== me.id && me.role !== "admin")) return no();
      const dl = u.searchParams.has("dl"); if (dl) await db.update(videos).set({ downloadedAt: new Date() }).where(eq(videos.id, v.id));
      /* large file: the browser fetches it straight from private storage with a link that lasts one hour */
      if (useBlob) { const to = new URL(await link("get", p, 3600)); if (dl) to.searchParams.set("download", "1"); return new Response(null, { status: 302, headers: { Location: to.href, "Cache-Control": "no-store" } }) }
    }
  }
  const f = await open(p); if (!f) return no();
  if (p.startsWith("sample/") && !Buffer.isBuffer(f.stream)) f.stream = Buffer.from(await new Response(f.stream).arrayBuffer()); // Safari asks for parts of a sound
  const h = new Headers({ "Content-Type": TYPE[p.split(".").pop()!] ?? "application/octet-stream", "Cache-Control": "private, max-age=86400", "Accept-Ranges": "bytes", ...(u.searchParams.has("dl") ? { "Content-Disposition": 'attachment; filename="video.mp4"' } : {}) });
  if (Buffer.isBuffer(f.stream)) {
    const b = f.stream, m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") ?? "");
    if (m) { const a = +m[1], z = Math.min(m[2] ? +m[2] : b.length - 1, b.length - 1); if (a > z) return no(416); h.set("Content-Range", `bytes ${a}-${z}/${b.length}`); return new Response(new Uint8Array(b.subarray(a, z + 1)), { status: 206, headers: h }) }
    h.set("Content-Length", String(b.length)); return new Response(new Uint8Array(b), { headers: h });
  }
  return new Response(f.stream, { headers: h });
}
/* development only: the worker on this computer saves its files here */
export async function PUT(req: Request, c: C) {
  const p = (await c.params).path.join("/"), u = new URL(req.url); if (useBlob) return no(405); try { safePath(p) } catch { return no() }
  if (!checkSig("put", p, u)) return no(403); await save(p, Buffer.from(await req.arrayBuffer()), "application/octet-stream"); return Response.json({ ok: true });
}
