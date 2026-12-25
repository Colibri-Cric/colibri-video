/* Sends the private voices of this computer to the app's private Blob store. Run once, after "vercel link": node scripts/voices.mjs */
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
for (const kind of ["ref", "sample"]) for (const f of readdirSync(`voices-private/${kind}`)) {
  execFileSync("vercel", ["blob", "put", `voices-private/${kind}/${f}`, "--pathname", `${kind}/${f}`, "--access", "private", "--allow-overwrite"], { shell: process.platform === "win32", stdio: ["ignore", "ignore", "inherit"] });
  console.log(`${kind}/${f}`);
}
