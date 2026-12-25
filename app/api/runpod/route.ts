import { openJobs, sync } from "@/lib/videos";
/* Runpod calls this when a video is finished. The message itself is not trusted: we ask Runpod for the real state of the job. */
export async function POST(req: Request) {
  const id = await req.json().then(x => typeof x?.id === "string" ? x.id.slice(0, 120) : "").catch(() => ""); if (id) for (const v of await openJobs(id)) await sync(v); return Response.json({ ok: true });
}
