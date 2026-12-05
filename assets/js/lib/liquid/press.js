/* Chạm kính: khi ấn xuống, nút PHÌNH TO và phát sáng trắng lan ra từ ĐÚNG ĐIỂM CHẠM (--px/--py); kéo ngón tay thì vệt sáng đi theo.
   Thả ra: thu về có nảy nhẹ. Lớp .lq-down được giữ tối thiểu 150ms để cú chạm nhanh vẫn thấy hiệu ứng.
   VUỐT ngang/dọc qua các nút cùng nhóm khi đang đè: viên kính chuyển sang nút nằm dưới ngón tay và GIÃN nhẹ theo hướng vuốt (--lq-sx/--lq-sy), nút vừa rời thu về. Thả trên nút khác không bấm nhầm. */
const SEL = ".btn,#btnMenu,.bell,.hdr-btn,.walletbtn,.chip,.cartbtn,.side-close,.cw-fab,.sk-chip,.pop-x,.sw,.tab,.nav-link,.lqc-it,.lqc-b,.sk-ic,.sk-send,.tile,.pcard,.lp-tile,.msx-card,.cat-card";
const GLOW = ".btn,#btnMenu,.bell,.hdr-btn,.walletbtn,.chip,.cartbtn,.side-close,.cw-fab,.sk-chip,.pop-x,.tile,.pcard,.lp-tile,.msx-card,.cat-card,.tab,.nav-link,.lqc-it";
/* Thanh nổi (thanh trên, thanh tab): đè xuống thì CẢ MẶT KÍNH phình ra, sáng lên và có quầng sáng ngay chỗ ngón tay — như kính của iPhone */
const BARS = "#tabbar,#hdr";
/* Nhóm nút kề nhau: chỉ chuyển kính giữa các nút cùng một nhóm */
const GROUP = ".lqc-bd,.lqc-hd,.seg,#hdr,.acts,.btn-row,.chips,.chiprow,#lqEditBar,#lqMusic,.sk-modes,.pop-foot,[data-lq-g]";
const groupOf = t => t.closest(GROUP) || t.parentElement;
let px = 0, py = 0, sp = 0, spT = 0;
let on = false, cur = null, downAt = 0, tid = 0, raf = 0, last = null, bar = null, barAt = 0, barTid = 0;
const setXY = (t, e) => { const r = t.getBoundingClientRect(); t.style.setProperty("--px", Math.round((e.clientX - r.left) / Math.max(1, r.width) * 1000) / 10 + "%"); t.style.setProperty("--py", Math.round((e.clientY - r.top) / Math.max(1, r.height) * 1000) / 10 + "%"); };
const down = e => {
  const bb = e.target.closest && e.target.closest(BARS);
  if (bb && !(e.target.closest && e.target.closest("input,textarea,select"))) { if (bar && bar !== bb) bar.classList.remove("lq-hold"); clearTimeout(barTid); bar = bb; barAt = performance.now(); setXY(bb, e); bb.classList.add("lq-hold"); }
  const t = e.target.closest && e.target.closest(SEL); if (!t || t.disabled || t.getAttribute("aria-disabled") === "true") return;
  if (cur && cur !== t) release(cur, true); cur = t; downAt = performance.now(); clearTimeout(tid); px = e.clientX; py = e.clientY; sp = 0;
  if (t.matches(GLOW)) setXY(t, e); t.classList.add("lq-down");
};
const move = e => {
  if (bar) setXY(bar, e);
  if (!cur) { /* rê chuột: vệt sáng nhẹ theo con trỏ trên nút */
    if (e.pointerType === "touch") return; last = e; if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; const t = last && last.target && last.target.closest && last.target.closest(GLOW); if (t) setXY(t, last); }); return;
  }
  if (cur.matches(GLOW)) setXY(cur, e);
  if (e.pointerType === "touch" || e.buttons) swipe(e);
};
/* Vuốt khi đang đè: chuyển kính sang nút dưới ngón tay (cùng nhóm) và giãn nhẹ theo hướng vuốt */
function swipe(e) {
  const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
  const el = document.elementFromPoint(e.clientX, e.clientY), n = el && el.closest ? el.closest(SEL) : null;
  if (n && n !== cur && !n.disabled && n.getAttribute("aria-disabled") !== "true" && groupOf(n) === groupOf(cur) && !n.matches(".sw")) {
    const old = cur; old.classList.add("lq-left"); old.style.removeProperty("--lq-sx"); old.style.removeProperty("--lq-sy"); release(old, true);
    cur = n; downAt = performance.now(); n.classList.remove("lq-left"); if (n.matches(GLOW)) setXY(n, e); n.classList.add("lq-down");
  }
  const d = Math.hypot(dx, dy); sp = sp * .6 + Math.min(1, d / 22) * .4;
  const k = cur.matches(".tab,.sw") ? 0 : sp, ax = d ? Math.abs(dx) / d : 1, ay = d ? Math.abs(dy) / d : 0, base = cur.matches(".lqc-it") ? 1.07 : 1.1;
  cur.style.setProperty("--lq-sx", (base + .13 * k * ax - .05 * k * ay).toFixed(3)); cur.style.setProperty("--lq-sy", (base + .13 * k * ay - .05 * k * ax).toFixed(3));
  clearTimeout(spT); const c = cur; spT = setTimeout(() => { c.style.removeProperty("--lq-sx"); c.style.removeProperty("--lq-sy"); }, 140);
}
function release(t, now) {
  const fin = () => { t.classList.remove("lq-down"); if (t.classList.contains("btn")) { t.classList.remove("lq-jelly"); void t.offsetWidth; t.classList.add("lq-jelly"); t.addEventListener("animationend", () => t.classList.remove("lq-jelly"), { once: true }); } };
  const wait = now ? 0 : Math.max(0, 150 - (performance.now() - downAt)); if (!wait) fin(); else tid = setTimeout(fin, wait);
}
const up = () => {
  const t = cur; cur = null; clearTimeout(spT); if (t) { t.style.removeProperty("--lq-sx"); t.style.removeProperty("--lq-sy"); release(t); }
  document.querySelectorAll(".lq-left").forEach(x => x.classList.remove("lq-left"));
  if (bar) { const b = bar; bar = null; const wait = Math.max(0, 180 - (performance.now() - barAt)); clearTimeout(barTid); barTid = setTimeout(() => b.classList.remove("lq-hold"), wait); }
};
/* liên kết kéo bằng chuột bị trình duyệt biến thành kéo-thả và huỷ chuỗi con trỏ → chặn khi đang đè vào một nút */
const noDrag = e => { if (cur) e.preventDefault(); };
export function initPress() {
  if (on) return; on = true; document.addEventListener("dragstart", noDrag); document.addEventListener("pointerdown", down, { passive: true }); document.addEventListener("pointermove", move, { passive: true });
  ["pointerup", "pointercancel", "dragend"].forEach(n => document.addEventListener(n, up, { passive: true }));
}
export function stopPress() {
  if (!on) return; on = false; document.removeEventListener("pointerdown", down); document.removeEventListener("pointermove", move); document.removeEventListener("dragstart", noDrag); ["pointerup", "pointercancel", "dragend"].forEach(n => document.removeEventListener(n, up));
  clearTimeout(tid); clearTimeout(barTid); cur = null; bar = null; document.querySelectorAll(".lq-down,.lq-hold,.lq-left").forEach(t => t.classList.remove("lq-down", "lq-hold", "lq-left"));
}
