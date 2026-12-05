/* Cổng vào của Nox Liquid: nạp CSS → bật giao diện → khởi động từng phần. Tắt thì dọn sạch về giao diện chuẩn. */
import { ensureCss } from "./css.js";
import { applyUi, getLqMat } from "../prefs.js";
import { initFilters, stopFilters, refract, unrefract, prune, supportsRefract } from "./filters.js";
import { GLASS_HOSTS, ensureGlass, clearGlass, pruneGlass } from "./glass.js";
import { initPress, stopPress } from "./press.js";
import { initIndicator, stopIndicator } from "./indicator.js";
import { initBg, stopBg } from "./bg.js";
import { initLogo, stopLogo } from "./logo.js";
import { initEdit, stopEdit2 } from "./edit.js";
import { initCats, stopCats } from "./cats.js";
import { initMusic, stopMusic } from "./music.js";
import { initSkiasUi, stopSkiasUi } from "./skias-ui.js";
let running = false, starting = null, mo = null, mo2 = null, scanT = 0;
/* Phần tử được gắn khúc xạ thật (SVG). Khung nổi (thanh, popup, cửa sổ nổi…) được lọc bằng LỚP KÍNH riêng .lq-gl (glass.js) để các nút bên trong cũng khúc xạ được;
   mọi nút / mục nhỏ có thân kính cũng khúc xạ. Thẻ nội dung ở chế độ Trong không còn backdrop-filter nên nút trong thẻ cũng bóp méo được.
   Chỉ phần tử đang nằm trong (hoặc gần) màn hình mới giữ bộ lọc (IntersectionObserver) để máy vẫn mượt. */
const ITEMS = ".sk-glass,.btn,#btnMenu,.bell,.hdr-btn,.walletbtn,.cartbtn,.chip,.cw-fab,.side-close,.pop-x,.lqc-it,.lqc-b,.sk-chip,.sk-ic,.sk-send";
const refracting = () => getLqMat() !== "solid" && document.documentElement.classList.contains("lq-refract");
let io = null;
const seen = el => { if (el.dataset.lqR) return; el.dataset.lqR = "1"; if (io) io.observe(el); else refract(el); };
function scanRefract() {
  prune(); pruneGlass(); if (!refracting()) return;
  if (!io && "IntersectionObserver" in window) io = new IntersectionObserver(es => es.forEach(en => { if (!en.target.isConnected) return; en.isIntersecting ? refract(en.target) : unrefract(en.target); }), { rootMargin: "120px" });
  document.querySelectorAll(GLASS_HOSTS).forEach(h => seen(ensureGlass(h)));
  document.querySelectorAll(ITEMS).forEach(seen);
}
/* Trang đổi nội dung / có mục mới thêm vào: quét lại sau khi DOM yên 0,14s (bỏ qua thay đổi bên trong bộ lọc SVG) */
const rescanLater = () => { clearTimeout(scanT); scanT = setTimeout(() => { if (running) scanRefract(); }, 140); };
const onMut = ms => { if (ms.some(m => !(m.target instanceof SVGElement) && [...m.addedNodes].some(n => n.nodeType === 1))) rescanLater(); };
function clearRefract() {
  if (io) { io.disconnect(); io = null; }
  document.querySelectorAll("[data-lq-r]").forEach(el => { unrefract(el); delete el.dataset.lqR; }); clearGlass();
}
/* Popup nở ra từ chính nút đã bấm: nhớ điểm bấm gần nhất, rồi đặt gốc hiệu ứng cho popup vừa mở */
let trig = null;
const onDown = e => { const b = e.target && e.target.closest && e.target.closest("button,a,.btn,[role=button]"); const r = (b || e.target).getBoundingClientRect ? (b || e.target).getBoundingClientRect() : null; trig = { t: performance.now(), x: r ? r.left + r.width / 2 : e.clientX, y: r ? r.top + r.height / 2 : e.clientY }; };
function placeOrigin(root) {
  if (root.dataset.lqO) return; root.dataset.lqO = "1"; if (!trig || performance.now() - trig.t > 900) return;
  const box = root.querySelector(".pop"); if (!box) return;
  if (root.dataset.variant === "sheet") { root.style.setProperty("--lq-ox", Math.round(trig.x - innerWidth / 2) + "px"); root.style.setProperty("--lq-oy", Math.round(trig.y - innerHeight / 2) + "px"); }
  else { root.style.setProperty("--lq-tox", Math.round(trig.x - box.offsetLeft) + "px"); root.style.setProperty("--lq-toy", Math.round(trig.y - box.offsetTop) + "px"); }
}
const onPrefs = () => { if (!running) return; if (getLqMat() !== "solid" && supportsRefract()) document.documentElement.classList.add("lq-refract"); if (refracting()) scanRefract(); else clearRefract(); };
export function start() {
  if (running) return Promise.resolve(); if (starting) return starting;
  starting = ensureCss().then(() => {
    applyUi(); document.dispatchEvent(new CustomEvent("lq-start")); running = true;
    initFilters(); initBg(); initLogo(); initPress(); initCats(); initMusic(); initEdit(); initSkiasUi();
    requestAnimationFrame(() => { initIndicator(); scanRefract(); });
    mo = new MutationObserver(() => { document.querySelectorAll(".pop-root:not([data-lq-o])").forEach(placeOrigin); requestAnimationFrame(scanRefract); }); mo.observe(document.body, { childList: true });
    mo2 = new MutationObserver(onMut); mo2.observe(document.body, { childList: true, subtree: true }); addEventListener("ssw:route", rescanLater);
    document.addEventListener("pointerdown", onDown, true); document.addEventListener("prefs-change", onPrefs);
    document.dispatchEvent(new CustomEvent("lq-ready"));
  }).finally(() => { starting = null; });
  return starting;
}
export function stop() {
  if (!running) { applyUi(); return; } running = false; if (mo) mo.disconnect(); mo = null; if (mo2) mo2.disconnect(); mo2 = null; clearTimeout(scanT); removeEventListener("ssw:route", rescanLater);
  clearRefract(); document.removeEventListener("pointerdown", onDown, true); document.removeEventListener("prefs-change", onPrefs);
  stopSkiasUi(); stopMusic(); stopCats(); stopEdit2(); stopIndicator(); stopPress(); stopLogo(); stopBg(); stopFilters(); applyUi();
  document.dispatchEvent(new CustomEvent("lq-stop"));
}
export const isRunning = () => running;
export { toggleEdit, isEditing, startEdit, stopEdit } from "./edit.js";
export { toggleCats, setMode as setCatsMode, catsMode } from "./cats.js";
