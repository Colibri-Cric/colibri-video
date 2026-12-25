import "server-only";
import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as auth from "./auth-schema";
import * as app from "./app-schema";

/* Neon in production. On a computer, "npm run db" starts a small local database at the address in .env.local. */
export const schema = { ...auth, ...app };
type DB = NodePgDatabase<typeof schema>;
const g = globalThis as unknown as { __db?: DB };
if (process.env.VERCEL && !process.env.DATABASE_URL) console.error("DATABASE_URL is missing: connect the Neon database in Vercel");
function connect() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 5000, connectionTimeoutMillis: 15000 });
  pool.on("error", e => console.warn("idle database connection closed:", e.message)); // Neon closes quiet connections; without this the server would stop
  return drizzle(pool, { schema });
}
export const db: DB = (g.__db ??= connect());
