/* Chụp nhanh giao diện Liquid: node tests/liq-shot.mjs <thư mục ra> [theme=dark|light] [mat=clear|frost|solid] [mobile] */
import { createRequire } from "node:module";
import fs from "node:fs";
import { startServer } from "./server.mjs";
import { fakeFirebaseSource, GIS_STUB } from "./fake-firebase.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const out = process.argv[2] || "/tmp/lqshots", theme = process.argv[3] || "dark", mat = process.argv[4] || "clear", mobile = process.argv.includes("mobile"), pages = (process.env.PAGES || "/,/settings,/login,/missions").split(",");
fs.mkdirSync(out, { recursive: true });
const { srv, port } = await startServer(); const BASE = "http://127.0.0.1:" + port;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: mobile, hasTouch: mobile });
await ctx.addCookies(["ssw_ui=liquid", ...(process.env.SPLASH ? [] : ["ssw_nosplash=1"]), "ssw_theme=" + theme, "ssw_lang=en", ...(mat !== "clear" ? ["ssw_lq_mat=" + mat] : [])].map(c => { const [name, value] = c.split("="); return { name, value, url: BASE }; }));
await ctx.addInitScript(() => { try { localStorage.setItem("ssw_skias", "0"); localStorage.setItem("ssw_cookie_ok", "1"); } catch (_) {} });
await ctx.route("**/*", route => {
  const u = route.request().url();
  if (u.startsWith(BASE)) return route.continue();
  if (/firebase-app-compat\.js/.test(u)) return route.fulfill({ contentType: "text/javascript", body: fakeFirebaseSource() });
  if (/firebase-(auth|database)-compat\.js/.test(u)) return route.fulfill({ contentType: "text/javascript", body: "" });
  if (/accounts\.google\.com\/gsi\/client/.test(u)) return route.fulfill({ contentType: "text/javascript", body: GIS_STUB });
  if (/jsdelivr|fonts\.googleapis/.test(u)) return route.fulfill({ contentType: "text/css", body: "" });
  return route.abort();
});
const page = await ctx.newPage(); const errs = [];
page.on("pageerror", e => errs.push("pageerror: " + e.message)); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push("console: " + m.text()); });
for (const p of pages) {
  await page.goto(BASE + p, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(+(process.env.WAIT || 1800));
  for (const t of ["Got it", "Hide for 2 hours"]) { const b = page.getByRole("button", { name: t }); if (await b.count()) { await b.first().click().catch(() => {}); await page.waitForTimeout(900); break; } }
  const name = (p === "/" ? "home" : p.replace(/\W+/g, "_").replace(/^_/, "")) + (mobile ? "-m" : "") + "-" + theme + "-" + mat;
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: !!process.env.FULL }); console.log("shot", name);
}
console.log("errors:", errs.length ? errs : "none");
await browser.close(); srv.close();
