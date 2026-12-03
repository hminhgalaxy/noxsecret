/* Liệt kê chữ tiếng Việt trong mã chưa có bản dịch EN: node tools/i18n-check.mjs [file ...]  (không đối số = toàn bộ assets/js, trừ i18n-en.js)
   Tách chuỗi theo thẻ HTML và ${...}, thử dịch từng đoạn bằng từ điển D + mẫu P giống i18n.js. Dùng kết quả để viết file cho tools/i18n-add.mjs. */
import fs from "node:fs"; import path from "node:path";
const dict = (await import("../assets/js/lib/i18n-en.js")).default;
const VI = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
function tr(k) { let o = dict.D[k]; if (o === undefined && k.includes("Noxeras")) { const r = tr(k.split("Noxeras").join("NOXERAS")); if (r !== undefined) return r; }
  if (o === undefined) for (const [re, rep] of dict.P) { const r = re.exec(k); if (r) { o = rep.replace(/\$(\d)/g, (_, i) => { const c = r[+i]; if (c === undefined) return ""; const x = c.length < k.length ? tr(c.replace(/\s+/g, " ").trim()) : undefined; return x === undefined ? c : x; }); break; } } return o; }
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.js$/.test(e.name) && e.name !== "i18n-en.js" ? [path.join(d, e.name)] : []);
const root = new URL("../assets/js", import.meta.url).pathname, files = process.argv.length > 2 ? process.argv.slice(2) : walk(root), out = new Map();
for (const f of files) { const s = fs.readFileSync(f, "utf8");
  for (const m of s.matchAll(/`((?:[^`\\]|\\[\s\S])*)`|"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'/g)) { const raw = m[1] ?? m[2] ?? m[3]; if (!VI.test(raw)) continue;
    const text = raw.replace(/\$\{[^}]*\}/g, "\u0001").replace(/<[^>]*>/g, "\u0001");
    for (let seg of text.split("\u0001")) { seg = seg.replace(/\\n/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim(); if (seg.length < 2 || !VI.test(seg)) continue;
      if (/translate="no"/.test(raw) && false) continue; if (tr(seg) === undefined) { const k = seg; if (!out.has(k)) out.set(k, path.relative(root, f)); } } } }
for (const [k, f] of out) console.log(f + "\t" + k); console.error("chưa dịch:", out.size);
