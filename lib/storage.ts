import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import path from "path";
import fs from "fs/promises";
import { del, get, issueSignedToken, presignUrl, put } from "@vercel/blob";
import { APP_URL } from "./env";

/* Private Vercel Blob in production. Without a Blob store, files go to .data/files (development only). */
export const useBlob = !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
if (!useBlob && process.env.VERCEL) console.error("No Blob store is connected: files cannot be saved");
const ROOT = path.resolve(".data/files");
export const safePath = (p: string) => { if (!/^[\w-]+(\/[\w.-]+)+$/.test(p) || p.includes("..")) throw new Error("bad path"); return p };
const local = (p: string) => path.join(/* turbopackIgnore: true */ ROOT, safePath(p));
const key = () => process.env.BETTER_AUTH_SECRET || "dev-only";
export const sign = (op: string, p: string, exp: number) => createHmac("sha256", key()).update(`${op}|${p}|${exp}`).digest("hex");
export function checkSig(op: string, p: string, u: URL) { const exp = Number(u.searchParams.get("exp")), s = Buffer.from(u.searchParams.get("sig") || ""), w = Buffer.from(sign(op, p, exp)); return exp > Date.now() && s.length === w.length && timingSafeEqual(s, w) }

export async function save(p: string, body: Buffer, type: string) {
  safePath(p);
  if (useBlob) { await put(p, body, { access: "private", contentType: type, allowOverwrite: true }); return p }
  await fs.mkdir(path.dirname(local(p)), { recursive: true }); await fs.writeFile(local(p), body); return p;
}
export async function open(p: string): Promise<{ stream: ReadableStream | Buffer; size?: number } | null> {
  if (useBlob) { const r = await get(safePath(p), { access: "private" }); return r?.stream ? { stream: r.stream, size: r.blob.size ?? undefined } : null }
  try { const b = await fs.readFile(local(p)); return { stream: b, size: b.length } } catch { return null }
}
export async function remove(paths: (string | null | undefined)[]) {
  const l = paths.filter((p): p is string => !!p); if (!l.length) return;
  if (useBlob) await del(l); else await Promise.all(l.map(p => fs.rm(local(p), { force: true })));
}
/* temporary links given to the video worker, so it never holds our storage key */
export async function link(op: "get" | "put", p: string, seconds: number, type?: string): Promise<string> {
  const exp = Date.now() + seconds * 1000; safePath(p);
  if (!useBlob) return `${APP_URL}/api/files/${p}?op=${op}&exp=${exp}&sig=${sign(op, p, exp)}`;
  // Blob works out the type from the file name, and calls .flac "audio/x-flac"
  const t = await issueSignedToken({ pathname: p, operations: [op], validUntil: exp, ...(type ? { allowedContentTypes: type === "audio/flac" ? [type, "audio/x-flac"] : [type], maximumSizeInBytes: 400e6 } : {}) });
  const r = op === "get" ? await presignUrl(t, { access: "private", operation: "get", pathname: p, validUntil: exp }) : await presignUrl(t, { access: "private", operation: "put", pathname: p, validUntil: exp, allowOverwrite: true });
  return r.presignedUrl;
}
export const fileUrl = (p: string) => `/api/files/${p}`;
export const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 20);
