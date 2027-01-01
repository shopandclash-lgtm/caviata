// Storage on Upstash Redis (add it from the Vercel Marketplace). Each store is one Redis hash.
import crypto from "node:crypto";
async function redis(...cmd) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw Object.assign(new Error("Database not connected. See README."), { status: 503 });
  const r = await fetch(url, { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify(cmd) });
  const d = await r.json();
  if (!r.ok || d.error) throw new Error("Database: " + (d.error || r.status));
  return d.result;
}
const tag = s => crypto.createHash("sha1").update(s).digest("hex");
// Saves only if nobody else changed the value since it was read
const SAVE = "local c=redis.call('HGET',KEYS[1],ARGV[1]) if ARGV[3]=='new' then if c then return 0 end elseif ARGV[3]~='' then if not c or redis.sha1hex(c)~=ARGV[3] then return 0 end end redis.call('HSET',KEYS[1],ARGV[1],ARGV[2]) return 1";
export function getStore({ name }) {
  const raw = k => redis("HGET", name, k);
  return {
    async get(k) { const s = await raw(k); return s ? JSON.parse(s) : null; },
    async getWithMetadata(k, o) {
      const s = await raw(k); if (!s) return null;
      const v = JSON.parse(s);
      return o?.type === "arrayBuffer" ? { data: Buffer.from(v.b64, "base64"), metadata: v.metadata } : { data: v, etag: tag(s) };
    },
    async setJSON(k, v, o = {}) { return { modified: (await redis("EVAL", SAVE, 1, name, k, JSON.stringify(v), o.onlyIfNew ? "new" : o.onlyIfMatch || "")) === 1 }; },
    async set(k, buf, o) { await redis("HSET", name, k, JSON.stringify({ b64: buf.toString("base64"), metadata: o.metadata })); },
    async list() { return { blobs: (await redis("HKEYS", name)).map(key => ({ key })) }; }
  };
}
// At most 90 requests a minute from one address
export async function tooMany(ip) {
  const k = "rate:" + tag(ip) + ":" + Math.floor(Date.now() / 60000);
  const n = await redis("INCR", k); if (n === 1) await redis("EXPIRE", k, 120);
  return n > 90;
}
