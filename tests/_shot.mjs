/* Công cụ chụp màn hình để rà giao diện (không nằm trong bộ test). Biến môi trường:
   OUT thư mục ảnh · MODE=m|d (điện thoại|máy tính) · UI=std|liquid · LOGIN=dev|user|none · THEME=dark|light · LANG=vi|en
   PAGES="/a|/b" (mỗi trang có thể kèm "@eval:mã" chạy sau khi tải) · GL=1 (bật kính "frosted") · SEED_FILE=json (dữ liệu mẫu thêm) */
import { createRequire } from "node:module"; import fs from "node:fs";
import { startServer } from "./server.mjs"; import { fakeFirebaseSource, GIS_STUB, SEED } from "./fake-firebase.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const E = process.env, OUT = E.OUT || "/tmp/shots", MOBILE = (E.MODE || "d") === "m", UI = E.UI || "liquid", LOGIN = E.LOGIN || "user";
fs.mkdirSync(OUT, { recursive: true });
const { srv, port } = await startServer(); const BASE = "http://127.0.0.1:" + port;
const TS = `window.turnstile={render(el,o){window.__tsOpts=o;setTimeout(()=>o.callback('TEST-TOKEN'),20);return 'w1'},reset(){setTimeout(()=>window.__tsOpts.callback('TEST-TOKEN'),20)},remove(){}};`;
const PUTER = `window.puter={ai:{chat:async m=>({message:{content:"AI mock: "+m[m.length-1].content}})}};`;
const seed = JSON.parse(JSON.stringify(SEED)); if (E.SEED_FILE) Object.assign(seed, JSON.parse(fs.readFileSync(E.SEED_FILE, "utf8")));
const browser = await chromium.launch();
const ctx = await browser.newContext(MOBILE ? { viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await ctx.addInitScript(o => { try { localStorage.setItem("ssw_skias", o.skias); localStorage.setItem("ssw_ck", "1"); localStorage.setItem("ssw_lang", o.lang); sessionStorage.setItem("ssw_splash", "1"); sessionStorage.setItem("ssw_notice_seen", "1700000500000"); } catch (_) {}
  const set = (k, v) => { document.cookie = k + "=" + encodeURIComponent(v) + ";path=/;max-age=31536000"; };
  set("ssw_theme", o.theme); if (o.ui === "liquid") set("ssw_ui", "liquid"); if (o.gl) set("ssw_glass", "1"); if (o.ver) set("ssw_os_ver", o.ver); }, { skias: E.NOXAI || E.SKIAS || "0", lang: E.LANG || "en", theme: E.THEME || "dark", ui: UI, gl: E.GL, ver: E.OSVER || "" });
await ctx.route("**/*", route => { const u = route.request().url();
  if (u.startsWith(BASE)) return route.continue();
  if (/firebase-app-compat\.js/.test(u)) return route.fulfill({ contentType: "text/javascript", body: fakeFirebaseSource({ seed }) });
  if (/firebase-(auth|database)-compat\.js/.test(u)) return route.fulfill({ contentType: "text/javascript", body: "" });
  if (/accounts\.google\.com\/gsi\/client/.test(u)) return route.fulfill({ contentType: "text/javascript", body: GIS_STUB });
  if (/challenges\.cloudflare\.com\/turnstile/.test(u)) return route.fulfill({ contentType: "text/javascript", body: TS });
  if (/js\.puter\.com/.test(u)) return route.fulfill({ contentType: "text/javascript", body: PUTER });
  if (/jsdelivr|fonts\.googleapis/.test(u)) return route.fulfill({ contentType: "text/css", body: "" });
  return route.abort(); });
const page = await ctx.newPage(); const errs = [];
page.on("pageerror", e => errs.push("pageerror: " + e.message)); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push("console: " + m.text()); });
const go = async p => { await page.goto(BASE + p); await page.waitForSelector("#view .page, #view > *", { timeout: 9000 }).catch(() => {}); await page.waitForTimeout(450); };
if (LOGIN !== "none") { await page.goto(BASE + "/login"); await page.waitForFunction(() => window.__tsOpts); await page.waitForTimeout(100);
  await page.fill("#email", LOGIN === "dev" ? "hminhgalaxy@gmail.com" : "user@example.com"); await page.fill("#password", LOGIN === "dev" ? "devpass" : "userpass"); await page.click(".auth-card button[type=submit]");
  await page.waitForFunction(() => document.querySelector("#hdrAcc") && document.querySelector("#hdrAcc").dataset.state === "in", null, { timeout: 9000 }).catch(() => errs.push("không đăng nhập được")); await page.waitForTimeout(400); }
const pages = (E.PAGES || "/").split("|"); let i = 0;
for (const spec of pages) { const [p, ev] = spec.split("@eval:"); await go(p);
  if (ev) { await page.evaluate(ev).catch(e => errs.push("eval: " + e.message)); await page.waitForTimeout(700); }
  const name = (E.PREFIX || "") + String(++i).padStart(2, "0") + "-" + (p.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home") + ".png";
  await page.screenshot({ path: OUT + "/" + name, fullPage: E.FULL === "1" }); console.log("ảnh", name); }
if (errs.length) console.log("LỖI:\n" + errs.join("\n")); else console.log("không có lỗi JS");
await browser.close(); srv.close();
