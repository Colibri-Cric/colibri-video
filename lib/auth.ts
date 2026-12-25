import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { jwt } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "./db";
import { APP_URL, MCP_URL } from "./env";

export const auth = betterAuth({
  appName: "Colibri Vidéo",
  baseURL: APP_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 10 },
  user: { additionalFields: {
    role: { type: "string", defaultValue: "member", input: false },
    /* personal monthly limit in cents (AI + video together); empty = only the team budget applies */
    limitCents: { type: "number", required: false, input: false },
    disabled: { type: "boolean", defaultValue: false, input: false },
  } },
  rateLimit: { enabled: true, storage: "database", customRules: { "/sign-in/email": { window: 60, max: 8 } } },
  session: { expiresIn: 60 * 60 * 24 * 30 },
  /* accounts are created only from an invitation link, never through the public endpoint */
  disabledPaths: ["/token", "/sign-up/email"],
  plugins: [
    jwt({ disableSettingJwtHeader: true }),
    mcp({ loginPage: "/login", consentPage: "/consent", resource: MCP_URL, allowDynamicClientRegistration: true, allowUnauthenticatedClientRegistration: true, clientRegistrationDefaultApplicationType: "infer" }),
    cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
    nextCookies(),
  ],
});

export type User = { id: string; name: string; email: string; role: string; limitCents: number | null; disabled: boolean };
export const currentUser = cache(async (): Promise<User | null> => {
  const s = await auth.api.getSession({ headers: await headers() });
  const u = s?.user as User | undefined;
  return u && !u.disabled ? u : null;
});
export async function requireUser(): Promise<User> { const u = await currentUser(); if (!u) redirect("/login"); return u }
export async function requireAdmin(): Promise<User> { const u = await requireUser(); if (u.role !== "admin") redirect("/"); return u }
