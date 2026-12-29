// Run ONCE on a fresh copy of the template, after editing client.json
import fs from "node:fs";
import crypto from "node:crypto";
const c = JSON.parse(fs.readFileSync("client.json"));
const html = c.name.replace(/&/g, "&amp;");
const swaps = [["Shop Cafe &amp; Bakehouse", html], ["Shop Cafe & Bakehouse", c.name], ["Shop Cafe and Bakehouse", c.name.replace(/&/g, "and")], ["Shop", c.shortName], ["Kano", c.city], ["shop-donuts", c.storeId], ['"ZC-"', `"${c.orderPrefix}-"`], ["--purple:#573525", `--purple:${c.darkColor}`], ["--ink:#573525", `--ink:${c.darkColor}`], ["#573525", c.mainColor], ["#EE9042", c.accentColor], ["#ff2aa8", c.mainColor], ["#ff0080", c.accentColor], ["#2c0c6b", c.darkColor]];
const all = new RegExp(swaps.map(([a]) => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
const map = Object.fromEntries(swaps);
for (const f of ["public/index.html", "public/shop.js", "public/admin.html", "public/admin.js", "public/style.css", "netlify/functions/api.mjs"])
  fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(all, m => map[m]));
const key = crypto.randomBytes(32).toString("hex"), api = "netlify/functions/api.mjs";
fs.writeFileSync(api, fs.readFileSync(api, "utf8").replace(/OWNER_KEY_HASH = "[a-f0-9]{64}"/, `OWNER_KEY_HASH = "${crypto.createHash("sha256").update(key).digest("hex")}"`));
console.log("Add this to STORES in your owner app, and keep it private:");
console.log(JSON.stringify({ name: c.name, url: "https://PUT-STORE-ADDRESS-HERE", key, rate: 500 }));
console.log("Done. Now replace public/logo.png and search for TEMPLATE.");
