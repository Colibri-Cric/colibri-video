import { timingSafeEqual } from "crypto";
import { daily } from "@/lib/videos";
export const maxDuration = 300;
export async function GET(req: Request) {
  const a = Buffer.from(req.headers.get("authorization") ?? ""), b = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ""}`);
  if (!process.env.CRON_SECRET || a.length !== b.length || !timingSafeEqual(a, b)) return new Response(null, { status: 401 }); return Response.json(await daily());
}
