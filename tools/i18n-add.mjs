/* Thêm bản dịch EN: node tools/i18n-add.mjs file.txt  (mỗi dòng "tiếng Việt|English"; chuỗi trùng khóa sẽ được ghi đè).
   Mẫu có số/tên chèn: dòng bắt đầu bằng "~" → "~regex|bản dịch với $1 $2" (thêm vào P, trước các mẫu chung chung). */
import fs from "node:fs";
const P = new URL("../assets/js/lib/i18n-en.js", import.meta.url), src = fs.readFileSync(P, "utf8");
const lines = fs.readFileSync(process.argv[2], "utf8").split("\n").map(l => l.replace(/\r$/, "")).filter(l => l.trim() && !l.startsWith("#"));
const dEnd = src.indexOf("\n};\nconst P"); if (dEnd < 0) throw new Error("không thấy cuối D");
const have = new Map(); for (const m of src.slice(0, dEnd).matchAll(/^("(?:[^"\\]|\\.)*"): (".*"),?$/gm)) have.set(JSON.parse(m[1]), m[0]);
let add = [], pats = [], over = 0, text = src;
for (const l of lines) { const i = l.lastIndexOf("|"); if (i < 0) throw new Error("thiếu | : " + l);
  if (l[0] === "~") { const k = l.slice(1, i), v = l.slice(i + 1); pats.push(`  [/${k}/, ${JSON.stringify(v)}],`); continue; }
  const k = l.slice(0, i).replace(/\s+/g, " ").trim(), v = l.slice(i + 1).trim();
  if (have.has(k)) { text = text.replace(have.get(k), (have.get(k).endsWith(",") ? `${JSON.stringify(k)}: ${JSON.stringify(v)},` : `${JSON.stringify(k)}: ${JSON.stringify(v)}`)); over++; } else add.push(`${JSON.stringify(k)}: ${JSON.stringify(v)}`); }
if (add.length) { const e = text.indexOf("\n};\nconst P"); text = text.slice(0, e) + ",\n" + add.join(",\n") + text.slice(e); }
if (pats.length) { const e = text.indexOf("const P = ["); const nl = text.indexOf("\n", e); text = text.slice(0, nl + 1) + pats.join("\n") + "\n" + text.slice(nl + 1); }
fs.writeFileSync(P, text); console.log("thêm", add.length, "· ghi đè", over, "· mẫu", pats.length);
