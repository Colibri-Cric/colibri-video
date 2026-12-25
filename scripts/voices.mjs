/* Sends the voices kept in voices-private to the app's private storage. The app then makes the safety copy in the database by itself (backupVoices, every day).
   Online, from an empty folder linked to the project (.env.local here would replace the online settings):
     vercel link, then vercel env run -e production -- node <this folder>/scripts/voices.mjs
   On this computer: node --env-file=.env.local scripts/voices.mjs */
import { copyFileSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { put } from "@vercel/blob";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const TYPE = { wav: "audio/wav", txt: "text/plain", mp3: "audio/mpeg" }, blob = process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID; let n = 0;
const jobs = ["ref", "sample"].flatMap(kind => readdirSync(`voices-private/${kind}`).map(f => `${kind}/${f}`));
async function send(path) {
  if (blob) await put(path, readFileSync(`voices-private/${path}`), { access: "private", contentType: TYPE[path.split(".").pop()], allowOverwrite: true });
  else { mkdirSync(`.data/files/${path.split("/")[0]}`, { recursive: true }); copyFileSync(`voices-private/${path}`, `.data/files/${path}`) }
  n++;
}
await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await send(jobs.shift()) }));
console.log(n, "files sent to", blob ? "the private online storage" : "this computer's storage");
