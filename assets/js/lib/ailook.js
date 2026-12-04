/* Ngoại hình Nox AI (giọt nước) — dev chỉnh ở Dev › Nox AI, lưu thành một chuỗi JSON ngắn trong nox_theme/aiLook (ai cũng đọc được).
   Mọi người dùng áp dụng ngay: màu, cỡ, mắt, nụ cười, hiệu ứng suy nghĩ, hiệu ứng vui. Thiếu / sai khóa thì dùng giá trị mặc định. */
export const DEF = { h: 205, s: 90, g: 1, k: "m", eyes: "dots", smile: "soft", think: "ripple", happy: "hop", idle: 1 };
export const OPT = {
  k: ["s", "m", "l"],
  eyes: ["dots", "oval", "none"],
  smile: ["soft", "wide", "cat"],
  think: ["ripple", "orbit", "wobble", "sparkle", "bubbles", "cloud"],
  happy: ["hop", "spin", "splash"]
};
export const LABEL = {
  k: { s: "Nhỏ", m: "Vừa", l: "Lớn" },
  eyes: { dots: "Mắt tròn", oval: "Mắt bầu dục", none: "Không mắt" },
  smile: { soft: "Cười nhẹ", wide: "Cười rộng", cat: "Cười mèo" },
  think: { ripple: "Gợn nước", orbit: "Chấm xoay quanh", wobble: "Lắc như thạch", sparkle: "Lấp lánh", bubbles: "Bong bóng bay lên", cloud: "Đám mây suy nghĩ" },
  happy: { hop: "Nhảy lên", spin: "Xoay tròn", splash: "Bắn nước" }
};
const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d; };
const pick = (v, list, d) => (list.includes(v) ? v : d);

export function parse(str) {
  let o = {}; try { o = typeof str === "string" && str ? JSON.parse(str) : (str && typeof str === "object" ? str : {}); } catch (_) { o = {}; }
  return {
    h: num(o.h, 0, 360, DEF.h), s: num(o.s, 30, 100, DEF.s), g: num(o.g, 0, 1, DEF.g),
    k: pick(o.k, OPT.k, DEF.k), eyes: pick(o.eyes, OPT.eyes, DEF.eyes), smile: pick(o.smile, OPT.smile, DEF.smile),
    think: pick(o.think, OPT.think, DEF.think), happy: pick(o.happy, OPT.happy, DEF.happy), idle: num(o.idle, 0, 1, DEF.idle)
  };
}
export const stringify = look => JSON.stringify(parse(look));

/* Áp dụng lên một phần tử gốc (#sk hoặc khung xem trước): đặt biến màu + thuộc tính dữ liệu để CSS chọn kiểu */
export function applyLook(root, look) {
  if (!root) return; const l = parse(look), st = root.style;
  st.setProperty("--skd-c1", `hsl(${l.h} 100% 84%)`); st.setProperty("--skd-c2", `hsl(${l.h} ${l.s}% 60%)`); st.setProperty("--skd-c3", `hsl(${l.h} ${l.s}% 40%)`);
  st.setProperty("--skd-ink", `hsl(${l.h} 70% 15%)`); st.setProperty("--skd-rim", `hsl(${l.h} 80% 30% / .38)`); st.setProperty("--skd-glow", `hsl(${l.h} 95% 62% / ${(0.5 * l.g).toFixed(2)})`);
  root.dataset.skdK = l.k; root.dataset.skdEyes = l.eyes; root.dataset.skdSmile = l.smile; root.dataset.skdThink = l.think; root.dataset.skdHappy = l.happy; root.dataset.skdIdle = String(l.idle);
}

let off = null;
/* Đọc ngoại hình do dev đặt (nox_theme/aiLook) và áp dụng ngay khi nó đổi */
export async function bindLook(root) {
  applyLook(root, DEF); if (off) { off(); off = null; }
  try {
    const S = await import("./store.js"); const run = () => applyLook(root, S.store.theme && S.store.theme.aiLook);
    run(); off = S.subscribe(t => { if (t === "theme") run(); });
  } catch (_) { /* không có kết nối: giữ mặc định */ }
}
export function unbindLook() { if (off) off(); off = null; }
