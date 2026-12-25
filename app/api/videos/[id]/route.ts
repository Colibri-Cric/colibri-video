import { currentUser } from "@/lib/auth";
import { getVideo, sync } from "@/lib/videos";
/* where a video stands; asked every few seconds while its page is open */
export async function GET(_: Request, c: RouteContext<"/api/videos/[id]">) {
  const u = await currentUser(); if (!u) return new Response(null, { status: 401 }); let v = await getVideo((await c.params).id, u); if (!v) return new Response(null, { status: 404 });
  v = await sync(v); return Response.json({ status: v.status, step: v.step, progress: v.progress, error: v.error }, { headers: { "Cache-Control": "no-store" } });
}
