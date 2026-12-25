import "server-only";
/* Runpod Serverless in production; WORKER_URL points to a worker on this computer during development. */
const base = () => process.env.WORKER_URL && !process.env.VERCEL ? process.env.WORKER_URL.replace(/\/$/, "") : `https://api.runpod.ai/v2/${process.env.RUNPOD_ENDPOINT_ID}`;
export const workerReady = () => !!((process.env.WORKER_URL && !process.env.VERCEL) || (process.env.RUNPOD_API_KEY && process.env.RUNPOD_ENDPOINT_ID));
async function call(path: string, body?: unknown) {
  const r = await fetch(base() + path, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${process.env.RUNPOD_API_KEY ?? ""}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw Object.assign(new Error(`worker ${r.status}`), { status: r.status }); return r.json();
}
export type Job = { id: string; status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED" | "FAILED" | "CANCELLED" | "TIMED_OUT"; output?: unknown; error?: string; executionTime?: number };
export const run = (input: unknown, webhook?: string): Promise<Job> => call("/run", { input, ...(webhook ? { webhook } : {}), policy: { executionTimeout: 20 * 60_000, ttl: 2 * 3600_000 } });
export const status = (id: string): Promise<Job> => call(`/status/${encodeURIComponent(id)}`);
export const cancel = (id: string): Promise<Job> => call(`/cancel/${encodeURIComponent(id)}`, {});
