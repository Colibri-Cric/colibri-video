export const APP_URL = (process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
export const MCP_URL = `${APP_URL}/api/mcp`;
/* Runpod price per second of a 16 GB card ($0.58 per hour on 2026-12-25); used to count each video's cost */
export const RUNPOD_RATE = Number(process.env.RUNPOD_PRICE_PER_HOUR || 0.58) / 3600;
