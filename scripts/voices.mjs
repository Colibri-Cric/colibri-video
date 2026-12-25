/* Sends the voices kept in voices-private to the app: the private storage, which the app reads, and a safety copy in the database.
   Online:           vercel env run -e production -- node scripts/voices.mjs
   On this computer: node --env-file=.env.local scripts/voices.mjs */
import { copyFileSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { put } from "@vercel/blob";
import pg from "pg";
const TYPE = { wav: "audio/wav", txt: "text/plain", mp3: "audio/mpeg" }, blob = process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID;
if (!blob && !/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("No Blob store or no database: check the environment");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
const known = new Set((await db.query("select id from voices")).rows.map(r => r.id)); let n = 0;
for (const kind of ["ref", "sample"]) for (const f of readdirSync(`voices-private/${kind}`)) {
  const id = f.match(/^[a-z]+/)[0], path = `${kind}/${f}`, data = readFileSync(`voices-private/${path}`); if (!known.has(id)) { console.log("not in the list, skipped:", f); continue }
  if (blob) await put(path, data, { access: "private", contentType: TYPE[f.split(".").pop()], allowOverwrite: true });
  else { mkdirSync(`.data/files/${kind}`, { recursive: true }); copyFileSync(`voices-private/${path}`, `.data/files/${path}`) }
  await db.query("insert into voice_files (voice_id, path, data) values ($1, $2, $3) on conflict (voice_id, path) do update set data = excluded.data", [id, path, data]); n++;
}
console.log(n, "files sent"); await db.end();
