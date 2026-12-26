import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { and, count, eq, gt, isNotNull, isNull } from "drizzle-orm";
import { auth } from "./auth";
import { db } from "./db";
import { invites } from "./db/app-schema";
import { session, user } from "./db/auth-schema";
import { APP_URL } from "./env";

const hash = (t: string) => createHash("sha256").update(t).digest("hex");
export const noUsers = async () => (await db.select({ n: count() }).from(user))[0].n === 0;
export function setupCodeOk(c: string) { const want = process.env.SETUP_CODE ?? ""; if (want.length < 12) return false; return timingSafeEqual(Buffer.from(hash(c)), Buffer.from(hash(want))) }

/* One secret link does both jobs: it creates the account, or sets a new password when the account exists. */
export async function makeInvite(email: string, name: string, role: string, teamKeys: boolean) {
  const token = randomBytes(24).toString("base64url"); email = email.toLowerCase();
  await db.delete(invites).where(and(eq(invites.email, email), isNull(invites.usedAt)));
  await db.insert(invites).values({ tokenHash: hash(token), email, name, role, teamKeys, expiresAt: new Date(Date.now() + 7 * 864e5) });
  return `${APP_URL}/invite/${token}`;
}
const open = (t: string) => and(eq(invites.tokenHash, hash(t)), isNull(invites.usedAt), gt(invites.expiresAt, new Date()));
/* a link already used means the access exists: the page then offers to sign in */
export const usedInvite = async (token: string) => (await db.select({ id: invites.id }).from(invites).where(and(eq(invites.tokenHash, hash(token)), isNotNull(invites.usedAt)))).length > 0;
export async function readInvite(token: string) {
  const [i] = await db.select().from(invites).where(open(token)); if (!i) return null;
  const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, i.email)); return { email: i.email, name: i.name, exists: !!u };
}
export async function createUser(email: string, name: string, password: string, role: string, teamKeys = role === "admin") {
  const r = await auth.api.signUpEmail({ body: { email: email.toLowerCase(), name, password } });
  await db.update(user).set({ role, teamKeys, emailVerified: true }).where(eq(user.id, r.user.id));
}
export async function acceptInvite(token: string, name: string, password: string) {
  const [i] = await db.update(invites).set({ usedAt: new Date() }).where(open(token)).returning(); if (!i) return false; // single use, even with two clicks
  try {
    const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, i.email));
    if (!u) await createUser(i.email, name || i.name || i.email.split("@")[0], password, i.role, i.teamKeys);
    else { const c = await auth.$context; await c.internalAdapter.updatePassword(u.id, await c.password.hash(password)); await db.delete(session).where(eq(session.userId, u.id)); await auth.api.signInEmail({ body: { email: i.email, password } }) }
    return true;
  } catch (e) { await db.update(invites).set({ usedAt: null }).where(eq(invites.id, i.id)); throw e }
}
