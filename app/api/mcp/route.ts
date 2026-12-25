import { createMcpHandler } from "@modelcontextprotocol/server";
import { requireMcpAuth } from "@better-auth/mcp";
import { eq } from "drizzle-orm";
import { auth, type User } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/auth-schema";
import { MCP_URL } from "@/lib/env";
import { mcpServer } from "@/lib/mcp";
export const maxDuration = 300;
/* every request is checked: valid sign-in, and a person whose access is still open */
const handle = requireMcpAuth(auth, async (req, claims) => {
  const [u] = claims.sub ? await db.select().from(user).where(eq(user.id, claims.sub)) : []; if (!u || u.disabled) return new Response(null, { status: 403 });
  return createMcpHandler(() => mcpServer(u as User)).fetch(req);
}, { resource: MCP_URL });
export const POST = (req: Request) => handle(req);
export const GET = (req: Request) => handle(req);
