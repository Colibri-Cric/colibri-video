import assert from "node:assert/strict";
import { test } from "node:test";
process.env.BETTER_AUTH_SECRET = "test-secret-for-the-key-storage-only"; process.env.DATABASE_URL ??= "postgres://x:x@127.0.0.1:1/x";
test("a stored key is unreadable, tied to its owner, and cannot be altered", async () => {
  const { seal, unseal } = await import("../lib/keys"), key = "abcd-1234-efgh-5678", x = seal(key, "u1", "gemini");
  assert.equal(unseal(x, "u1", "gemini"), key); assert.ok(!Buffer.from(x, "base64").toString("latin1").includes(key)); assert.notEqual(x, seal(key, "u1", "gemini"));
  assert.throws(() => unseal(x, "u2", "gemini")); assert.throws(() => unseal(x, null, "gemini")); assert.throws(() => unseal(x, "u1", "openai"));
  const b = Buffer.from(x, "base64"); b[b.length - 1] ^= 1; assert.throws(() => unseal(b.toString("base64"), "u1", "gemini"));
});
test("every model that can be chosen has a price", async () => {
  const { MODELS, modelOf } = await import("../lib/services"), { PRICES } = await import("../lib/ai/types");
  for (const m of Object.values(MODELS).flat()) assert.ok(PRICES[m.id], m.id);
  assert.equal(modelOf("gemini", "gemini-4-carbon", true).id, "gemini-helium"); assert.equal(modelOf("gemini", "gemini-4-carbon", false).id, "gemini-4-carbon"); assert.equal(modelOf("openai", "unknown", false).id, "gpt-6.2-sol");
});
test("estimates stay under the amount set aside", async () => {
  const { MODELS, AIS } = await import("../lib/services"), { estimate } = await import("../lib/ai/cost");
  for (const a of AIS) for (const m of MODELS[a]) { const e = estimate(a, m.id); assert.ok(e > 0 && e < m.hold, `${m.id} ${e}`); console.log(m.id, e.toFixed(3)) }
});
