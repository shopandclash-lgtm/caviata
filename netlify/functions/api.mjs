import { getStore } from "@netlify/blobs";
import seed from "../seed.mjs";
import crypto from "node:crypto";
export const config = { path: "/api/*", rateLimit: { windowLimit: 90, windowSize: 60, aggregateBy: ["ip", "domain"] } };
const env = k => process.env[k] || "";
const json = (d, status = 200, h = {}) => Response.json(d, { status, headers: { "Cache-Control": "no-store", ...h } });
class Err extends Error { constructor(m, s = 400) { super(m); this.status = s; } }
// TEMPLATE: store ID below ("shop-donuts"), order prefix ("ZC-") and payment descriptions ("Shop")
// Owner app access for this store. Only the fingerprint of the key is kept here.
const OWNER_KEY_HASH = "eed41dbdc529bc4ab1b7b4fb92aa36d02c96de5c7aa9e4c945bab56689b06178";
const blank = () => ({ products: structuredClone(seed), orders: [], promos: [], paystack: null, fails: {} });
const store = () => getStore({ name: "shop-donuts", consistency: "strong" });
const read = async () => (await store().get("db", { type: "json" })) || blank();
// Atomic update: retries if someone else saved first
async function update(fn) {
  for (let i = 0; i < 8; i++) {
    const cur = await store().getWithMetadata("db", { type: "json" });
    const db = cur?.data || blank();
    const out = fn(db);
    const r = await store().setJSON("db", db, cur ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
    if (r.modified) return out;
  }
  throw new Err("Store is busy, try again", 503);
}
const hmac = (alg, key, v) => crypto.createHmac(alg, key).update(v).digest("hex");
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash("sha256").update(String(a)).digest(), crypto.createHash("sha256").update(String(b)).digest());
const aesKey = () => crypto.createHash("sha256").update(env("ENCRYPTION_KEY")).digest();
function seal(t) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", aesKey(), iv);
  const d = Buffer.concat([c.update(t, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), d].map(b => b.toString("base64")).join(".");
}
function open(s) {
  const [iv, tag, d] = s.split(".").map(x => Buffer.from(x, "base64"));
  const c = crypto.createDecipheriv("aes-256-gcm", aesKey(), iv); c.setAuthTag(tag);
  return c.update(d, undefined, "utf8") + c.final("utf8");
}
const secretKey = (db, mode = db.mode) => { const k = db.paystack?.[mode]; if (!k) throw new Err("Payments are not set up yet", 503); return open(k.sealed); };
const text = (v, n) => String(v ?? "").trim().slice(0, n);
const int = (v, min, max) => { const x = Number(v); if (!Number.isInteger(x) || x < min || x > max) throw new Err("Check the numbers you entered"); return x; };
const price = p => p.sale > 0 && p.sale < p.price ? p.sale : p.price;

function quote(db, items, code) {
  if (!Array.isArray(items) || !items.length || items.length > 30) throw new Err("Your cart is empty");
  const want = {};
  for (const i of items) want[i.id] = (want[i.id] || 0) + int(i.qty, 1, 100);
  const promo = code ? db.promos.find(p => p.code === text(code, 30).toUpperCase() && p.active) : null;
  if (code && !promo) throw new Err("That discount code isn't valid");
  let total = 0, off = 0;
  const lines = Object.entries(want).map(([id, qty]) => {
    const p = db.products.find(x => x.id === id);
    if (!p || p.stock < qty) throw new Err((p ? p.name : "An item") + " doesn't have enough stock");
    const cost = price(p) * qty;
    if (promo && (!promo.productId || promo.productId === id)) off += Math.floor(cost * promo.percent / 100);
    total += cost;
    return { id, name: p.name, qty, price: price(p) };
  });
  return { lines, off, total: total - off };
}
const mcreds = (db, mode) => { const k = db.monnify?.[mode]; if (!k) throw new Err("Payments are not set up yet", 503); return JSON.parse(open(k.sealed)); };
async function mfy(c, mode, path, body) {
  const base = mode === "live" ? "https://api.monnify.com" : "https://sandbox.monnify.com";
  const a = await fetch(base + "/api/v1/auth/login", { method: "POST", headers: { Authorization: "Basic " + Buffer.from(c.api + ":" + c.secret).toString("base64") } }).then(r => r.json()).catch(() => ({}));
  const tok = a.responseBody?.accessToken;
  if (!tok) throw new Err("Monnify rejected these keys", 502);
  const r = await fetch(base + path, { method: body ? "POST" : "GET", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.requestSuccessful) throw new Err("Monnify could not process this request", 502);
  return d.responseBody;
}
// Creates the fee account inside the shop's own gateway account the first time it is needed
async function platformSub(g) {
  const bank = env("PLATFORM_BANK_CODE"), acct = env("PLATFORM_ACCOUNT_NUMBER");
  if (!bank || !/^\d{10}$/.test(acct)) return "";
  const key = g.gateway + ":" + g.mode + ":" + acct;
  let code = g.platform?.[key];
  if (code) return code;
  if (g.gateway === "monnify") {
    const r = await mfy(mcreds(g, g.mode), g.mode, "/api/v1/sub-accounts", [{ currencyCode: "NGN", bankCode: bank, accountNumber: acct, email: env("PLATFORM_EMAIL") || "fees@example.com", defaultSplitPercentage: 0 }]);
    code = r?.[0]?.subAccountCode;
  } else {
    code = (await paystack(secretKey(g), "/subaccount", { business_name: env("PLATFORM_ACCOUNT_NAME") || "Platform fee", settlement_bank: bank, account_number: acct, percentage_charge: 0 })).subaccount_code;
  }
  if (!code) throw new Error("No sub-account code returned");
  await update(d => { d.platform = { ...d.platform, [key]: code }; });
  return code;
}
async function paystack(key, path, body) {
  const r = await fetch("https://api.paystack.co" + path, { method: body ? "POST" : "GET", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.status) { console.error("Paystack:", path.split("?")[0], r.status, d.message); throw new Err("Paystack could not process this request", 502); }
  return d.data;
}
// Marks an order paid once, only after Paystack itself confirms amount and currency
async function confirm(ref) {
  const db = await read(), o = db.orders.find(x => x.ref === ref);
  if (!o) throw new Err("Order not found", 404);
  if (o.status !== "pending") return o.status;
  let ok, txRef;
  if (o.gateway === "monnify") {
    const t = await mfy(mcreds(db, o.mode), o.mode, "/api/v2/merchant/transactions/query?paymentReference=" + encodeURIComponent(ref));
    ok = t.paymentStatus === "PAID" && Number(t.amountPaid) === o.total; txRef = t.transactionReference;
  } else {
    const t = await paystack(secretKey(db, o.mode), "/transaction/verify/" + encodeURIComponent(ref));
    ok = t.status === "success" && t.amount === o.total * 100 && t.currency === "NGN";
  }
  if (!ok) return "pending";
  return update(d => {
    const order = d.orders.find(x => x.ref === ref);
    if (order.status !== "pending") return order.status;
    let short = false;
    for (const l of order.lines) {
      const p = d.products.find(x => x.id === l.id);
      if (!p || p.stock < l.qty) short = true;
      if (p) p.stock = Math.max(0, p.stock - l.qty);
    }
    order.paidAt = Date.now(); order.txRef = txRef; order.stage = "received"; if (!order.code) order.code = newCode(d);
    return order.status = short ? "paid-check-stock" : "paid";
  });
}
const sign = (exp, r) => exp + "." + r + "." + hmac("sha256", env("SESSION_SECRET"), exp + r + env("ADMIN_PASSWORD") + env("STAFF_PASSWORD"));
function roleOf(req) {
  const t = /(?:^|; )s=([^;]+)/.exec(req.headers.get("cookie") || "")?.[1], [exp, r] = (t || "").split(".");
  return t && (r === "owner" || r === "staff") && Number(exp) > Date.now() && same(t, sign(exp, r)) ? r : null;
}
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = d => { for (;;) { const c = Array.from({ length: 6 }, () => ALPHA[crypto.randomInt(ALPHA.length)]).join(""); if (!d.orders.some(o => o.code === c)) return c; } };
const cookie = (v, age) => ({ "Set-Cookie": `s=${v}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}` });

export default async (req, context) => {
  try {
    if (env("ADMIN_PASSWORD").length < 12 || env("SESSION_SECRET").length < 32 || env("ENCRYPTION_KEY").length < 32) throw new Err("Server setup incomplete. See README.", 503);
    const url = new URL(req.url), route = req.method + " " + url.pathname.slice(5);
    // Read-only figures for the owner app: no customer details, live paid orders only
    if (route === "GET summary") {
      const given = (req.headers.get("authorization") || "").replace("Bearer ", "");
      if (!same(crypto.createHash("sha256").update(given).digest("hex"), OWNER_KEY_HASH)) throw new Err("Not allowed", 401);
      return json((await read()).orders.filter(o => o.mode === "live" && o.status.startsWith("paid")).map(o => ({ at: o.paidAt, total: o.total, fee: o.fee || 0 })));
    }
    if (route === "POST webhook") {
      const raw = await req.text();
      const db = await read(), ps = req.headers.get("x-paystack-signature"), mp = req.headers.get("monnify-signature"), modes = ["test", "live"];
      const good = ps ? modes.some(m => db.paystack?.[m] && same(ps, hmac("sha512", secretKey(db, m), raw))) : !!mp && modes.some(m => db.monnify?.[m] && same(mp, hmac("sha512", mcreds(db, m).secret, raw)));
      if (!good) throw new Err("Bad signature", 401);
      const e = JSON.parse(raw);
      if (e.event === "charge.success") await confirm(e.data.reference);
      if (e.eventType === "SUCCESSFUL_TRANSACTION") await confirm(e.eventData.paymentReference);
      return json({ ok: true });
    }
    if (route.startsWith("GET img/")) {
      const id = route.slice(8);
      if (!/^[a-f0-9]{20}$/.test(id)) throw new Err("Not found", 404);
      const f = await getStore({ name: "images", consistency: "strong" }).getWithMetadata(id, { type: "arrayBuffer" });
      if (!f) throw new Err("Not found", 404);
      const keep = "public, max-age=31536000, immutable";
      return new Response(f.data, { headers: { "Content-Type": f.metadata.type, "Cache-Control": keep, "Netlify-CDN-Cache-Control": keep, "X-Content-Type-Options": "nosniff" } });
    }
    let b = {};
    if (req.method === "POST") {
      if (req.headers.get("origin") !== url.origin || !req.headers.get("content-type")?.startsWith("application/json")) throw new Err("Blocked request", 403);
      const raw = await req.text();
      if (raw.length > 250000) throw new Err("That upload is too large", 413);
      b = JSON.parse(raw);
    }
    if (route === "GET products") return json((await read()).products, 200, { "Cache-Control": "public, max-age=30" });
    if (route === "POST quote") return json(quote(await read(), b.items, b.code));
    if (route === "POST find") {
      const em = text(b.email, 120).toLowerCase(), ph = String(b.phone || "").replace(/\D/g, "").slice(-10);
      if (!em || ph.length < 10) throw new Err("Enter the email and phone number you ordered with");
      const mine = (await read()).orders.filter(o => o.status.startsWith("paid") && o.email.toLowerCase() === em && o.phone.replace(/\D/g, "").slice(-10) === ph && o.at > Date.now() - 14 * 864e5);
      return json(mine.slice(0, 5).map(o => ({ code: o.code, method: o.method, stage: o.stage || "received", lines: o.lines })));
    }
    if (route === "GET verify") {
      const ref = text(url.searchParams.get("reference"), 60), status = await confirm(ref);
      const o = status.startsWith("paid") ? (await read()).orders.find(x => x.ref === ref) : null;
      return json({ status, code: o?.code, method: o?.method });
    }
    if (route === "POST checkout") {
      const db = await read(), q = quote(db, b.items, b.code); if (!db.mode) throw new Err("Payments are not set up yet", 503);
      const cut = Math.floor(Number(env("PLATFORM_FEE"))) || 0;
      let sub = "";
      if (cut > 0 && q.total > cut) sub = await platformSub(db).catch(e => { console.error("Platform fee skipped:", e.message); return ""; });
      const fee = sub ? cut : 0;
      const c = { name: text(b.name, 80), email: text(b.email, 120), phone: text(b.phone, 20), method: b.method === "pickup" ? "pickup" : "delivery", address: text(b.address, 300) };
      if (!c.name || !/^\S+@\S+\.\S+$/.test(c.email) || !c.phone || (c.method === "delivery" && !c.address)) throw new Err("Fill in all your details");
      const ref = "ZC-" + crypto.randomBytes(9).toString("hex");
      await update(d => {
        d.orders.unshift({ ref, ...c, ...q, status: "pending", fee, mode: d.mode, gateway: d.gateway || "paystack", at: Date.now() });
        let pending = 0;
        d.orders = d.orders.filter(o => o.status !== "pending" || ++pending <= 200);
      });
      if (db.gateway === "monnify") {
        const mc = mcreds(db, db.mode), t = await mfy(mc, db.mode, "/api/v1/merchant/transactions/init-transaction", { amount: q.total, customerName: c.name, customerEmail: c.email, paymentReference: ref, paymentDescription: "Shop order", currencyCode: "NGN", contractCode: mc.contract, redirectUrl: url.origin + "/", paymentMethods: ["CARD", "ACCOUNT_TRANSFER"], incomeSplitConfig: fee ? [{ subAccountCode: sub, splitAmount: fee, feeBearer: false }] : [] });
        return json({ url: t.checkoutUrl });
      }
      const t = await paystack(secretKey(db), "/transaction/initialize", { email: c.email, amount: q.total * 100, currency: "NGN", reference: ref, callback_url: url.origin + "/", ...(fee ? { subaccount: sub, transaction_charge: (q.total - fee) * 100, bearer: "account" } : {}) });
      return json({ url: t.authorization_url });
    }
    if (route === "POST login") {
      const ip = hmac("sha256", env("SESSION_SECRET"), context.ip || "?").slice(0, 16);
      const who = same(b.password, env("ADMIN_PASSWORD")) ? "owner" : env("STAFF_PASSWORD").length >= 12 && same(b.password, env("STAFF_PASSWORD")) ? "staff" : null, ok = !!who;
      const locked = await update(d => {
        for (const k in d.fails) if (d.fails[k].until < Date.now()) delete d.fails[k];
        const f = d.fails[ip];
        if (f?.n >= 5) return true;
        if (!ok) d.fails[ip] = { n: (f?.n || 0) + 1, until: Date.now() + 15 * 60000 };
        else delete d.fails[ip];
      });
      if (locked) throw new Err("Too many tries. Wait 15 minutes.", 429);
      if (!ok) throw new Err("Wrong password", 401);
      return json({ ok: true }, 200, cookie(sign(String(Date.now() + 2 * 3600000), who), 7200));
    }
    const role = roleOf(req);
    if (!role) throw new Err("Please sign in", 401);
    if (role !== "owner" && !["GET admin", "POST stage", "POST logout", "POST product", "POST delete", "POST fulfil", "POST code"].includes(route)) throw new Err("Owner only", 403);
    if (route === "POST logout") return json({ ok: true }, 200, cookie("", 0));
    if (route === "GET admin") {
      const d = await read(), last = g => ({ test: d[g]?.test?.last4, live: d[g]?.live?.last4 });
      if (role !== "owner") return json({ role, products: d.products, promos: [], orders: d.orders.filter(o => o.status.startsWith("paid")).map(o => ({ ref: o.ref, name: o.name, phone: o.phone, address: o.address, lines: o.lines, method: o.method, code: o.code, stage: o.stage, status: o.status, delivered: o.delivered, collected: o.collected, at: o.at, total: 0, email: "" })) });
      return json({ role, platformFee: env("PLATFORM_ACCOUNT_NUMBER") ? Number(env("PLATFORM_FEE")) || 0 : 0, platformTo: env("PLATFORM_ACCOUNT_NUMBER").slice(-4), products: d.products, orders: d.orders, promos: d.promos, pay: { gateway: d.gateway || "paystack", mode: d.mode, paystack: last("paystack"), monnify: last("monnify") } });
    }
    if (route === "POST product") {
      const img = String(b.image || "");
      if (img && !/^(https:\/\/[^\s"'<>]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+)$/.test(img)) throw new Err("Use a JPG, PNG or WebP picture");
      let image = img;
      if (img.startsWith("data:")) {
        const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(img), buf = Buffer.from(m[2], "base64");
        if (buf.length > 180000) throw new Error("Picture too large");
        const id = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 20);
        await getStore({ name: "images", consistency: "strong" }).set(id, buf, { metadata: { type: m[1] } });
        image = "/api/img/" + id;
      }
      const p = { id: text(b.id, 40) || crypto.randomUUID(), name: text(b.name, 80), cat: ["hunger", "dessert", "craving"].includes(b.cat) ? b.cat : "hunger", about: text(b.about, 500), price: int(b.price, 100, 1e8), sale: int(b.sale || 0, 0, 1e8), stock: int(b.stock, 0, 1e6), image };
      if (!p.name) throw new Err("Give the product a name");
      await update(d => { const i = d.products.findIndex(x => x.id === p.id); if (i < 0) d.products.push(p); else { if (!img) { p.image = d.products[i].image; p.more = d.products[i].more; } d.products[i] = p; } });
    } else if (route === "POST promo") {
      const p = { code: text(b.code, 30).toUpperCase(), percent: int(b.percent, 1, 90), productId: text(b.productId, 40), active: true };
      if (!/^[A-Z0-9]{3,}$/.test(p.code)) throw new Err("Use 3 or more letters or numbers");
      await update(d => { d.promos = [...d.promos.filter(x => x.code !== p.code), p]; });
    } else if (route === "POST delete") {
      await update(d => { if (b.type === "promo") { if (role !== "owner") throw new Err("Owner only", 403); d.promos = d.promos.filter(x => x.code !== b.id); } else d.products = d.products.filter(x => x.id !== b.id); });
    } else if (route === "POST fulfil") {
      await update(d => { const o = d.orders.find(x => x.ref === b.ref && x.status.startsWith("paid")); if (!o) throw new Err("Only paid orders can be delivered"); o.delivered = !o.delivered; });
    } else if (route === "POST stage") {
      if (!["preparing", "ready"].includes(b.stage)) throw new Err("Unknown step");
      await update(d => { const o = d.orders.find(x => x.ref === b.ref && x.status.startsWith("paid") && !x.collected); if (!o) throw new Err("Order not found", 404); o.stage = b.stage; });
    } else if (route === "POST code") {
      const code = text(b.code, 10).toUpperCase().replace(/[^A-Z0-9]/g, "");
      const view = o => ({ name: o.name, phone: o.phone, method: o.method, address: o.address, lines: o.lines, collected: !!o.collected });
      if (!b.confirm) {
        const o = (await read()).orders.find(x => x.code === code && x.status.startsWith("paid"));
        if (!o) throw new Err("No paid order has that code", 404);
        return json(view(o));
      }
      const o = await update(d => {
        const x = d.orders.find(y => y.code === code && y.status.startsWith("paid"));
        if (!x) throw new Err("No paid order has that code", 404);
        if (x.collected) throw new Err("Already collected", 409);
        x.collected = Date.now(); x.delivered = true; x.stage = "collected";
        return x;
      });
      return json(view(o));
    } else if (route === "POST mode") {
      if (!same(b.password, env("ADMIN_PASSWORD"))) throw new Err("Wrong password", 403);
      await update(d => { if (!["test", "live"].includes(b.mode) || !d[d.gateway || "paystack"]?.[b.mode]) throw new Err("Save that gateway's key for this mode first"); d.mode = b.mode; });
    } else if (route === "POST decide") {
      // lock the order first so it can't be refunded twice
      const o = await update(d => {
        const x = d.orders.find(y => y.ref === b.ref);
        if (!x?.status.startsWith("paid") || x.delivered || (b.accept && x.accepted)) throw new Err("This order can't be changed");
        if (b.accept) x.accepted = true; else { x.was = x.status; x.status = "refunding"; }
        return x;
      });
      if (!b.accept) {
        try {
          const d0 = await read();
          if (o.gateway === "monnify") await mfy(mcreds(d0, o.mode), o.mode, "/api/v1/refunds/initiate-refund", { transactionReference: o.txRef, refundReference: "RF-" + o.ref, refundAmount: o.total, refundReason: "Order rejected by the shop", customerNote: "Refund from Shop" });
          else await paystack(secretKey(d0, o.mode), "/refund", { transaction: o.ref });
        }
        catch (e) { await update(d => { d.orders.find(y => y.ref === o.ref).status = o.was; }); throw e; }
        await update(d => {
          d.orders.find(y => y.ref === o.ref).status = "refunded";
          if (o.was === "paid") for (const l of o.lines) { const p = d.products.find(y => y.id === l.id); if (p) p.stock += l.qty; }
        });
      }
    } else if (route === "POST gateway") {
      if (!same(b.password, env("ADMIN_PASSWORD"))) throw new Err("Wrong password", 403);
      await update(d => { if (!["paystack", "monnify"].includes(b.gateway) || !d[b.gateway]?.[d.mode]) throw new Err("Save that gateway's key for the current mode first"); d.gateway = b.gateway; });
    } else if (route === "POST monnify") {
      if (!same(b.password, env("ADMIN_PASSWORD"))) throw new Err("Wrong password", 403);
      const c = { api: text(b.api, 80), secret: text(b.secret, 80), contract: text(b.contract, 30) }, m = /^MK_(TEST|PROD)_[A-Z0-9]+$/.exec(c.api);
      if (!m || c.secret.length < 20 || !/^\d+$/.test(c.contract)) throw new Err("Check the Monnify details");
      const mode = m[1] === "PROD" ? "live" : "test";
      await mfy(c, mode, "/api/v1/banks");
      await update(d => { d.monnify = { ...d.monnify, [mode]: { sealed: seal(JSON.stringify(c)), last4: c.api.slice(-4) } }; d.mode ||= mode; d.gateway ||= "monnify"; });
    } else if (route === "POST paystack") {
      if (!same(b.password, env("ADMIN_PASSWORD"))) throw new Err("Wrong password", 403);
      const k = text(b.secret, 200), m = /^sk_(test|live)_[A-Za-z0-9]{20,}$/.exec(k);
      if (!m) throw new Err("That isn't a Paystack secret key");
      await paystack(k, "/transaction?perPage=1");
      await update(d => { d.paystack = { ...d.paystack, [m[1]]: { sealed: seal(k), last4: k.slice(-4) } }; d.mode ||= m[1]; d.gateway ||= "paystack"; });
    } else throw new Err("Not found", 404);
    return json({ ok: true });
  } catch (e) {
    if (!e.status) console.error(e.message);
    return json({ error: e.status ? e.message : "Something went wrong" }, e.status || 500);
  }
};
