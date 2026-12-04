/* Cổng vào của Nox Liquid: nạp CSS → bật giao diện → khởi động từng phần. Tắt thì dọn sạch về giao diện chuẩn. */
import { ensureCss } from "./css.js";
import { applyUi, getLqMat } from "../prefs.js";
import { initFilters, stopFilters, refract, unrefract, prune, supportsRefract } from "./filters.js";
import { initPress, stopPress } from "./press.js";
import { initIndicator, stopIndicator } from "./indicator.js";
import { initBg, stopBg } from "./bg.js";
import { initLogo, stopLogo } from "./logo.js";
import { initEdit, stopEdit2 } from "./edit.js";
import { initCats, stopCats } from "./cats.js";
import { initMusic, stopMusic } from "./music.js";
import { initSkiasUi, stopSkiasUi } from "./skias-ui.js";
let running = false, starting = null, mo = null;
/* Phần tử được gắn khúc xạ thật (SVG): thanh nổi, popup, cửa sổ nổi và các nút. Thẻ nội dung chỉ dùng kính CSS để máy vẫn mượt. */
const REF = "#hdr,#tabbar,#lqCats,#lqMusic,#lqEditBar,section.pop,.cw-panel,.sk-hd,.sk-form,.sk-glass,.btn,#btnMenu,.bell,.hdr-btn,.walletbtn,.cartbtn,.chip,.cw-fab,.side-close,.pop-x";
const refracting = () => getLqMat() !== "solid";
function scanRefract() { prune(); if (!refracting()) return; document.querySelectorAll(REF).forEach(el => { if (!el.dataset.lqR) { el.dataset.lqR = "1"; refract(el); } }); }
function clearRefract() { document.querySelectorAll("[data-lq-r]").forEach(el => { unrefract(el); delete el.dataset.lqR; }); }
/* Popup nở ra từ chính nút đã bấm: nhớ điểm bấm gần nhất, rồi đặt gốc hiệu ứng cho popup vừa mở */
let trig = null;
const onDown = e => { const b = e.target && e.target.closest && e.target.closest("button,a,.btn,[role=button]"); const r = (b || e.target).getBoundingClientRect ? (b || e.target).getBoundingClientRect() : null; trig = { t: performance.now(), x: r ? r.left + r.width / 2 : e.clientX, y: r ? r.top + r.height / 2 : e.clientY }; };
function placeOrigin(root) {
  if (root.dataset.lqO) return; root.dataset.lqO = "1"; if (!trig || performance.now() - trig.t > 900) return;
  const box = root.querySelector(".pop"); if (!box) return;
  if (root.dataset.variant === "sheet") { root.style.setProperty("--lq-ox", Math.round(trig.x - innerWidth / 2) + "px"); root.style.setProperty("--lq-oy", Math.round(trig.y - innerHeight / 2) + "px"); }
  else { root.style.setProperty("--lq-tox", Math.round(trig.x - box.offsetLeft) + "px"); root.style.setProperty("--lq-toy", Math.round(trig.y - box.offsetTop) + "px"); }
}
const onPrefs = () => { if (!running) return; if (refracting()) { if (supportsRefract()) document.documentElement.classList.add("lq-refract"); scanRefract(); } else clearRefract(); };
export function start() {
  if (running) return Promise.resolve(); if (starting) return starting;
  starting = ensureCss().then(() => {
    applyUi(); document.dispatchEvent(new CustomEvent("lq-start")); running = true;
    initFilters(); initBg(); initLogo(); initPress(); initCats(); initMusic(); initEdit(); initSkiasUi();
    requestAnimationFrame(() => { initIndicator(); scanRefract(); });
    mo = new MutationObserver(() => { document.querySelectorAll(".pop-root:not([data-lq-o])").forEach(placeOrigin); requestAnimationFrame(scanRefract); }); mo.observe(document.body, { childList: true });
    document.addEventListener("pointerdown", onDown, true); document.addEventListener("prefs-change", onPrefs);
    document.dispatchEvent(new CustomEvent("lq-ready"));
  }).finally(() => { starting = null; });
  return starting;
}
export function stop() {
  if (!running) { applyUi(); return; } running = false; if (mo) mo.disconnect(); mo = null;
  clearRefract(); document.removeEventListener("pointerdown", onDown, true); document.removeEventListener("prefs-change", onPrefs);
  stopSkiasUi(); stopMusic(); stopCats(); stopEdit2(); stopIndicator(); stopPress(); stopLogo(); stopBg(); stopFilters(); applyUi();
  document.dispatchEvent(new CustomEvent("lq-stop"));
}
export const isRunning = () => running;
export { toggleEdit, isEditing, startEdit, stopEdit } from "./edit.js";
export { toggleCats, setMode as setCatsMode, catsMode } from "./cats.js";
