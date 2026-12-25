import { currentUser } from "@/lib/auth";
import { searchPhotos } from "@/lib/photos";
export const maxDuration = 60;
/* photo search; a plain request, so it never makes a save or an upload wait */
export async function GET(req: Request) {
  if (!await currentUser()) return new Response(null, { status: 401 }); const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 120);
  try { return Response.json(q ? await searchPhotos(q, 18) : []) } catch (e) { console.warn("photo search", (e as Error).message); return new Response(null, { status: 503 }) }
}
