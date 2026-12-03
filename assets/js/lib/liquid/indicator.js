/* Thấu kính trượt: viên kính TRONG lớn hơn mục đang chọn một chút (nhô ra khỏi mục), chạy dưới mục được chọn của nhóm chọn (.seg) và thanh tab dưới.
   Khi chạy sang mục khác nó GIÃN RA: mép đi trước chạy nhanh, mép phía sau chạy chậm rồi bắt kịp (như giọt kéo dài), tới nơi thì nhún nhẹ.
   Bấm giữ vào nhóm thì viên kính phình to hơn (--lq-is). Khúc xạ của viên kính được cập nhật khi nó dừng (filters.retarget). */
import { makeSpring } from "./spring.js";
import { refract, unrefract, retarget } from "./filters.js";
const HOSTS = ".seg,#tabbar";
const items = new Map(); /* host → { ind, L, R, y, hh, base, ... } */
let mo = null, on = false, tid = 0;
const PADX = 1, PADY = 0; /* viên kính chỉ lớn hơn mục đang chọn vài px — lúc nghỉ nằm gọn trong thanh, bấm giữ mới phình ra */
const activeOf = h => h.querySelector(".on:not(.lq-ind), [aria-checked='true'], [aria-selected='true']");
function attach(h) {
  if (items.has(h)) return;
  const ind = document.createElement("i"); ind.className = "lq-ind"; ind.setAttribute("aria-hidden", "true"); h.insertBefore(ind, h.firstChild); h.classList.add("lq-has-ind");
  const rec = { ind, L: 0, R: 0, y: 0, hh: 0, base: 1, settle: 0 };
  const paint = () => {
    const w = Math.max(0, rec.R - rec.L), st = Math.max(0, w / Math.max(1, rec.base) - 1), sy = 1 - Math.min(.14, st * .1);
    ind.style.width = w.toFixed(1) + "px"; ind.style.height = Math.max(0, rec.hh).toFixed(1) + "px";
    ind.style.transform = `translate(${rec.L.toFixed(1)}px,${rec.y.toFixed(1)}px) scale(var(--lq-is,1),calc(var(--lq-iy,1) * ${sy.toFixed(3)}))`;
    clearTimeout(rec.settle); rec.settle = setTimeout(() => retarget(ind), 160);
  };
  rec.sL = makeSpring(0, { k: 360, c: 24, onUpdate: v => { rec.L = v; paint(); } });
  rec.sR = makeSpring(0, { k: 360, c: 24, onUpdate: v => { rec.R = v; paint(); } });
  rec.sy = makeSpring(0, { k: 340, c: 26, onUpdate: v => { rec.y = v; paint(); } });
  rec.sh = makeSpring(0, { k: 340, c: 26, onUpdate: v => { rec.hh = v; paint(); } });
  rec.first = true; items.set(h, rec);
  const isBar = h.id === "tabbar", hx = isBar ? 1.08 : 1.05, hy = isBar ? 1.18 : 1.1; /* phình thêm nhưng vẫn nằm gọn trong thanh */
  const tabsOf = () => [...h.querySelectorAll(".tab")].filter(t => t.offsetParent);
  rec.dn = e => { if (e.target.closest && e.target.closest("button,.tab,[role=tab],[role=radio]")) { ind.style.setProperty("--lq-is", String(hx)); ind.style.setProperty("--lq-iy", String(hy)); rec.holding = true; rec.drag = false; rec.x0 = e.clientX; } };
  /* Kéo ngón tay dọc thanh tab: viên kính đi theo ngón tay (giãn như giọt), thả ra thì chọn mục đang nằm dưới */
  rec.mv = e => {
    if (!isBar || !rec.holding) return; if (!rec.drag && Math.abs(e.clientX - rec.x0) < 10) return;
    const tabs = tabsOf(); if (!tabs.length) return; rec.drag = true;
    const hr = h.getBoundingClientRect(), a = tabs[0], z = tabs[tabs.length - 1], x = Math.max(a.offsetLeft + a.offsetWidth / 2, Math.min(z.offsetLeft + z.offsetWidth / 2, e.clientX - hr.left)), half = rec.base / 2;
    const right = x > (rec.L + rec.R) / 2, lead = { k: 520, c: 30 }, lag = { k: 150, c: 17 };
    tune(rec.sR, right ? lead : lag); tune(rec.sL, right ? lag : lead); rec.sL.to(x - half); rec.sR.to(x + half); rec.x = x;
  };
  rec.up = e => {
    ind.style.removeProperty("--lq-is"); ind.style.removeProperty("--lq-iy");
    if (rec.drag && e && e.type === "pointerup") { const tabs = tabsOf(), x = rec.x, t = tabs.find(t => x >= t.offsetLeft && x <= t.offsetLeft + t.offsetWidth) || tabs[0]; if (t && !t.classList.contains("on")) t.click(); rec.suppress = true; setTimeout(() => { rec.suppress = false; }, 450); }
    const was = rec.drag; rec.holding = false; rec.drag = false; if (was) later(false);
  };
  rec.ck = e => { if (rec.suppress) { e.stopPropagation(); e.preventDefault(); } };
  rec.ds = e => { if (isBar) e.preventDefault(); }; /* liên kết kéo bằng chuột sẽ bị trình duyệt biến thành kéo-thả và huỷ chuỗi con trỏ */
  h.addEventListener("pointerdown", rec.dn, { passive: true }); h.addEventListener("pointermove", rec.mv, { passive: true }); h.addEventListener("click", rec.ck, true); h.addEventListener("dragstart", rec.ds);
  ["pointerup", "pointercancel", "pointerleave"].forEach(n => h.addEventListener(n, rec.up, { passive: true }));
  refract(ind, true);
}
function place(h, jump) {
  const rec = items.get(h); if (!rec) return; const a = activeOf(h);
  if (!a || a.offsetParent === null) { rec.ind.style.opacity = "0"; rec.first = true; return; }
  const j = jump || rec.first; rec.first = false; rec.ind.style.opacity = "1";
  const nl = a.offsetLeft - PADX, nr = a.offsetLeft + a.offsetWidth + PADX, goingRight = nr > rec.sR.target;
  /* mép đi trước nhanh, mép sau chậm → giãn ra giữa chặng */
  const lead = { k: 520, c: 30 }, lag = { k: 150, c: 17 };
  rec.base = a.offsetWidth + PADX * 2;
  tune(rec.sR, goingRight ? lead : lag); tune(rec.sL, goingRight ? lag : lead);
  rec.sL.to(nl, j); rec.sR.to(nr, j); rec.sy.to(a.offsetTop - PADY, j); rec.sh.to(a.offsetHeight + PADY * 2, j);
}
const tune = (sp, p) => sp.tune(p.k, p.c);
function scan(jump) {
  document.querySelectorAll(HOSTS).forEach(h => { if (!items.has(h)) { attach(h); place(h, true); } else place(h, !!jump); });
  items.forEach((rec, h) => { if (!h.isConnected) drop(h, rec); });
}
function drop(h, rec) {
  ["sL", "sR", "sy", "sh"].forEach(k => rec[k].stop()); clearTimeout(rec.settle); unrefract(rec.ind); rec.ind.remove(); h.classList.remove("lq-has-ind");
  h.removeEventListener("pointerdown", rec.dn); h.removeEventListener("pointermove", rec.mv); h.removeEventListener("click", rec.ck, true); h.removeEventListener("dragstart", rec.ds); ["pointerup", "pointercancel", "pointerleave"].forEach(n => h.removeEventListener(n, rec.up)); items.delete(h);
}
const later = jump => { clearTimeout(tid); tid = setTimeout(() => scan(jump), 30); };
export function initIndicator() {
  if (on) return; on = true; scan(true);
  mo = new MutationObserver(ms => { if (ms.some(m => m.target && m.target.classList && m.target.classList.contains("lq-ind"))) return; later(false); });
  mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "aria-checked", "aria-selected"] });
  addEventListener("resize", onResize); addEventListener("ssw:route", onRoute);
  document.fonts && document.fonts.ready && document.fonts.ready.then(() => scan(true));
}
const onResize = () => later(true), onRoute = () => setTimeout(() => scan(true), 120);
export function stopIndicator() {
  if (!on) return; on = false; mo && mo.disconnect(); removeEventListener("resize", onResize); removeEventListener("ssw:route", onRoute);
  [...items.entries()].forEach(([h, rec]) => drop(h, rec));
}
