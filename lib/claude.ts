import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "./db";
import { oauthConsent } from "./db/auth-schema";
/* since when this person has allowed Claude to save drafts here; null = never connected */
export const claudeSince = async (userId: string) => (await db.select({ at: oauthConsent.createdAt }).from(oauthConsent).where(eq(oauthConsent.userId, userId)).orderBy(asc(oauthConsent.createdAt)).limit(1))[0]?.at ?? null;
