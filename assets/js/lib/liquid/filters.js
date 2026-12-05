/* Khúc xạ kính thật bằng SVG: bản đồ độ lệch (feDisplacementMap) tính theo ĐỊNH LUẬT SNELL cho một thấu kính lồi có mép vát cong (squircle),
   tách ba kênh màu R/G/B lệch nhau chút ít để có viền sắc sai ở mép như kính thật. Giữa viên kính gần như KHÔNG méo; mép bẻ cong mạnh.
   Chỉ gắn vào các khung nổi và nút (không gắn vào mọi thẻ) để máy vẫn mượt. Các bộ lọc được DÙNG CHUNG theo kích thước (bucket 4px).
   backdrop-filter: url(#…) chỉ chạy trên trình duyệt nhân Chromium (Chrome/Edge/Opera/Android); nơi khác tự giữ kính trong có viền sáng (CSS đã có). */
const NS = "http://www.w3.org/2000/svg";
const MAX_POOL = 56;
let host = null, uid = 0;
const live = new Map();  /* phần tử → { key, ro, fixed } */
const pool = new Map();  /* key → { id, n } */
const mapCache = new Map();

export const supportsRefract = () => {
  try {
    const ua = navigator.userAgent || "";
    if (!/Chrome|Chromium|CriOS|Edg\//.test(ua) || /Firefox|FxiOS/.test(ua)) return false;
    return !!(window.CSS && CSS.supports && CSS.supports("backdrop-filter", "url(#a) blur(1px)"));
  } catch (_) { return false; }
};
function ensureHost() {
  if (host && host.isConnected) return host;
  host = document.createElementNS(NS, "svg"); host.setAttribute("width", "0"); host.setAttribute("height", "0"); host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:absolute;width:0;height:0;pointer-events:none";
  host.innerHTML = `<defs><filter id="lq-goo" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b"/>
    <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="g"/><feComposite in="SourceGraphic" in2="g" operator="atop"/></filter></defs>`;
  document.body.appendChild(host); return host;
}

/* Độ lệch theo độ sâu từ mép vào (0 = mép, 1 = hết mép vát): mặt cong y = (1 − (1 − x)^4)^¼, tia đi thẳng xuống, chiết suất 1,5. */
let prof = null;
function profile() {
  if (prof) return prof; const N = 160, a = new Float32Array(N); let mx = 0;
  for (let i = 0; i < N; i++) {
    const x = (i + .5) / N, u = 1 - Math.pow(1 - x, 4), slope = Math.pow(1 - x, 3) / Math.pow(Math.max(u, 1e-6), .75);
    const th = Math.atan(slope), thr = Math.asin(Math.min(1, Math.sin(th) / 1.5)), d = Math.tan(th - thr); a[i] = d; if (d > mx) mx = d;
  }
  for (let i = 0; i < N; i++) a[i] /= mx; return (prof = a);
}
/* Bản đồ: R = lệch ngang, G = lệch dọc (128 = không lệch). Hướng vào TÂM kính (phóng đại mép như thấu kính hội tụ). */
function mapFor(w, h, radius, bezel, mag, half) {
  const key = w + "x" + h + "r" + radius + "b" + bezel + "m" + mag + "s" + half; if (mapCache.has(key)) return mapCache.get(key);
  const cw = Math.max(8, Math.min(300, Math.round(w))), ch = Math.max(8, Math.min(300, Math.round(h))), sx = w / cw, sy = h / ch, pr = profile(), N = pr.length;
  const c = document.createElement("canvas"); c.width = cw; c.height = ch;
  const g = c.getContext("2d"), img = g.createImageData(cw, ch), d = img.data, r = Math.min(radius, w / 2, h / 2), hw = w / 2, hh = h / 2;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const px = (x + .5) * sx - hw, py = (y + .5) * sy - hh, qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), out = Math.hypot(ox, oy), sd = out + Math.min(Math.max(qx, qy), 0) - r; /* < 0 là bên trong khung */
    const depth = -sd; let dx = 0, dy = 0;
    if (depth >= 0 && depth < bezel) {
      const m = pr[Math.min(N - 1, Math.floor(depth / bezel * N))]; let nx, ny; /* pháp tuyến hướng ra ngoài */
      if (out > 0) { nx = ox / out * Math.sign(px || 1); ny = oy / out * Math.sign(py || 1); } else if (qx > qy) { nx = Math.sign(px || 1); ny = 0; } else { nx = 0; ny = Math.sign(py || 1); }
      dx = -nx * m; dy = -ny * m;
    }
    /* THẤU KÍNH: phóng đại cả mặt kính theo ĐỘ PHÓNG ĐẠI mag (1.2 = 120%): điểm cách tâm r lấy hình từ r/mag, tức dịch r·(1 − 1/mag) px */
    if (mag > 1 && depth >= 0) { const g = (1 - 1 / mag) / half; dx -= px * g; dy -= py * g; dx = Math.max(-1, Math.min(1, dx)); dy = Math.max(-1, Math.min(1, dy)); }
    const i = (y * cw + x) * 4; d[i] = 128 + dx * 127; d[i + 1] = 128 + dy * 127; d[i + 2] = 128; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); const url = c.toDataURL("image/png"); if (mapCache.size > 80) mapCache.clear(); mapCache.set(key, url); return url;
}
export const bezelOf = (w, h, k = .46) => Math.max(8, Math.min(38, Math.min(w, h) * k));
/* Hồ sơ khúc xạ: bz = độ dày vành (tỉ lệ cạnh ngắn), str = độ mạnh của lệch, mag = độ phóng đại mặt kính, disp = độ tách màu.
   B = thanh/khung lớn, S = nút nhỏ, L = viên thấu kính (tab, thanh chọn: nhỏ + có chữ bên dưới nên nhẹ tay để chữ vẫn đọc được), T = núm công tắc/thanh trượt, D = giọt nước Nox AI (viên tròn nhỏ, phóng nhẹ) */
const PF = { B: { bz: .46, str: 1, mag: 1, disp: 1 }, S: { bz: .4, str: .85, mag: 1.1, disp: .8 }, L: { bz: .2, str: .34, mag: 1, disp: 0 }, T: { bz: .3, str: .7, mag: 1.35, disp: .5 }, D: { bz: .34, str: .78, mag: 1.18, disp: .7 } };
function filterSvg(id, w, h, radius, pk = "B") {
  const f = PF[pk] || PF.B, bezel = bezelOf(w, h, f.bz), s = bezel * 2.1 * f.str, url = mapFor(w, h, radius, bezel, f.mag, s / 2);
  /* Mỗi kênh màu lệch một mức khác nhau (tán sắc). Lớp nền phía sau có thể BÁN TRONG SUỐT (khi nằm trong một thẻ cũng có backdrop-filter, nền chỉ gồm lớp phủ mờ của thẻ):
     nếu giữ alpha riêng từng kênh rồi trộn "screen", màu bị nhân với alpha ba lần và kính ngả XÁM ở giao diện sáng.
     Nên mỗi kênh được đặt alpha = 1 (chỉ mang giá trị màu), trộn xong mới cắt lại bằng alpha của ảnh đã lệch (dg). Nền đặc thì kết quả giống hệt trước. */
  const ch = (mat, sc, res) => `<feDisplacementMap in="SourceGraphic" in2="m" scale="${sc.toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="d${res}"/><feColorMatrix in="d${res}" type="matrix" values="${mat}" result="${res}"/>`;
  return `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB">
    <feImage href="${url}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
    ${ch("1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1", s * (1 - .1 * f.disp), "r")}${ch("0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 1", s, "g")}${ch("0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 1", s * (1 + .14 * f.disp), "b")}
    <feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen" result="rgb"/><feComposite in="rgb" in2="dg" operator="in"/></filter>`;
}
/* Bộ lọc cố định cho núm công tắc / núm thanh trượt khi bấm giữ (kích thước đúng như trong lq-controls.css) */
function staticFilters() {
  const defs = host.querySelector("defs"); if (defs.querySelector("#lq-th")) return;
  defs.insertAdjacentHTML("beforeend", filterSvg("lq-th", 58, 42, 21, "T") + filterSvg("lq-sl", 42, 28, 14, "T"));
}
const radiusOf = el => { const v = parseFloat(getComputedStyle(el).borderTopLeftRadius); return isFinite(v) ? v : 24; };
const bucket = v => Math.ceil(v / 4) * 4;
function acquire(w, h, r, pk) {
  const bw = bucket(w), bh = bucket(h), br = Math.min(Math.round(r / 2) * 2, bw / 2, bh / 2), key = bw + "x" + bh + "r" + br + "k" + pk; let p = pool.get(key);
  if (!p) { if (pool.size >= MAX_POOL) return null; p = { id: "lq-r" + (++uid), n: 0 }; pool.set(key, p); host.querySelector("defs").insertAdjacentHTML("beforeend", filterSvg(p.id, bw, bh, br, pk)); }
  p.n++; return { key, id: p.id };
}
function release(key) {
  const p = pool.get(key); if (!p) return; p.n--; if (p.n > 0) return; pool.delete(key); const f = host && host.querySelector("#" + p.id); if (f) f.remove();
}
const POP = "#side,#ckBar,#lqCats,#lqMusic,#lqEditBar,section.pop,.cw-panel,.sk-hd,.sk-form,.sk-logwrap,.sk-modes";
/* Thanh nổi phủ lên nội dung đang cuộn: làm mờ nhẹ để chữ phía sau không đè lên chữ trên thanh */
const BAR = "#hdr,#tabbar";
/* Mức phóng đại của thấu kính: viên chạy của tab/nhóm chọn phóng mạnh, nút nhỏ phóng nhẹ, khung lớn không phóng */
const LENS = ".lq-ind";
const LENS_S = ".btn,#btnMenu,.bell,.hdr-btn,.walletbtn,.cartbtn,.chip,.cw-fab,.side-close,.pop-x,.lqc-it,.lqc-b,.sk-chip,.sk-ic,.sk-send";
const pkOf = el => el.matches(LENS) ? "L" : el.matches(".sk-glass") ? "D" : el.matches(LENS_S) ? "S" : "B";
function apply(el, rec) {
  const r = el.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height); if (w < 14 || h < 14) return;
  const rr = radiusOf(el), bu = pkOf(el), sig = w + "x" + h + "r" + rr + "k" + bu; if (rec.sig === sig) return; rec.sig = sig;
  const old = rec.key, got = acquire(w, h, rr, bu); if (old) release(old);
  if (!got) { rec.key = null; el.style.webkitBackdropFilter = ""; el.style.backdropFilter = ""; return; }
  rec.key = got.key; const hs = el.classList.contains("lq-gl") && el.parentElement ? el.parentElement : el, extra = hs.matches(POP) ? "var(--lq-bf-pop)" : hs.matches(BAR) ? "var(--lq-bf-bar)" : "var(--lq-bfx)", v = `url(#${got.id}) ${extra}`;
  el.style.webkitBackdropFilter = v; el.style.backdropFilter = v;
}
/* fixed = true: không theo dõi đổi kích thước (dùng cho thanh trượt tab, tự gọi retarget khi dừng) */
export function refract(el, fixed) {
  if (!el || live.has(el) || !document.documentElement.classList.contains("lq-refract")) return;
  ensureHost(); const rec = { key: null, sig: "", ro: null, fixed: !!fixed };
  if (!fixed) { rec.ro = new ResizeObserver(() => apply(el, rec)); rec.ro.observe(el); }
  live.set(el, rec); apply(el, rec);
}
export function retarget(el) { const rec = live.get(el); if (rec) apply(el, rec); }
export function unrefract(el) {
  const rec = live.get(el); if (!rec) return; if (rec.ro) rec.ro.disconnect(); live.delete(el); if (rec.key) release(rec.key);
  el.style.webkitBackdropFilter = ""; el.style.backdropFilter = "";
}
export function prune() { [...live.keys()].forEach(el => { if (!el.isConnected) unrefract(el); }); }
export function clearAll() { [...live.keys()].forEach(unrefract); }
export function initFilters() { ensureHost(); staticFilters(); if (supportsRefract()) document.documentElement.classList.add("lq-refract"); }
export function stopFilters() { clearAll(); document.documentElement.classList.remove("lq-refract"); }
