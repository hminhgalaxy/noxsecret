/* Nền Nox Liquid: CHỈ còn khoảng trống có ô vuông như giao diện thường (do #bg của website vẽ) — không còn hiệu ứng nước.
   Nếu dev đặt ảnh/video riêng cho Nox Liquid (Dev Panel → Nox Liquid) thì nó nằm phía trên lưới. */
import { store, subscribe } from "../store.js";
import { esc } from "../util.js";
let el = null, un = null, sig = "";
function paint() {
  if (!el) return; const t = store.theme || {}, has = !!(t.lqBgData && t.lqBgType && t.lqBgType !== "none"), s = has ? t.lqBgType + "|" + String(t.lqBgData).length + "|" + String(t.lqBgData).slice(-40) : "";
  if (s === sig) return; sig = s; const med = el.querySelector(".lqmedia-w"); if (!med) return;
  med.innerHTML = has ? (t.lqBgType === "video" ? `<video class="lqmedia" src="${esc(t.lqBgData)}" autoplay muted loop playsinline></video><i class="lqshade"></i>` : `<img class="lqmedia" src="${esc(t.lqBgData)}" alt=""><i class="lqshade"></i>`) : "";
  document.body.classList.toggle("lq-has-bg", has);
}
export function initBg() {
  if (el) return; el = document.createElement("div"); el.id = "lqBg"; el.setAttribute("aria-hidden", "true"); el.innerHTML = `<div class="lqmedia-w"></div>`;
  document.body.insertBefore(el, document.body.firstChild); sig = "\0"; paint(); un = subscribe(t => { if (t === "theme") paint(); });
}
export function stopBg() { if (un) un(); un = null; if (el) el.remove(); el = null; sig = ""; document.body.classList.remove("lq-has-bg"); }
