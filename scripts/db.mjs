/* Local database for development only, stored in .data/db */
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
mkdirSync(".data", { recursive: true });
const db = await PGlite.create(".data/db");
await migrate(drizzle(db), { migrationsFolder: "drizzle" });
await new PGLiteSocketServer({ db, port: 5433, host: "127.0.0.1", maxConnections: 20 }).start();
console.log("Local database ready on port 5433");
