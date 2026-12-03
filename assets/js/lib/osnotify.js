/* Thông báo cập nhật Nox OS dạng popup (kính lỏng ở Nox Liquid): hiện phiên bản hiện tại → phiên bản mới.
   • Bản "sắp ra mắt": báo một lần, có đếm ngược.  • Bản đã ra: báo một lần, nút mở thẳng Nox OS để tự bấm cập nhật.
   Website KHÔNG tự cập nhật — popup chỉ dẫn tới Nox OS. Mỗi phiên bản chỉ báo một lần ở mỗi trạng thái (nhớ bằng cookie). */
import { esc, fmtTime, pad } from "./util.js";
import { ICO } from "./icons.js";
import * as S from "./store.js";
import * as V from "./osver.js";
import { openPopup, isPopupOpen } from "./popup.js";
import { navigate } from "./router.js";
import { drawOsArt } from "./liquid/os-art.js";

let timer = 0, edge = 0, clk = 0, booted = false, busy = false;
const left = ms => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return (d ? d + "d " : "") + pad(h) + ":" + pad(m) + ":" + pad(s % 60); };
const splashOn = () => { const e = document.getElementById("splash"); return !!e && getComputedStyle(e).display !== "none"; };
const quiet = () => splashOn() || document.getElementById("maint")?.classList.contains("on") || /^\/(login|register|forgot-password|skibos)(\/|$)/.test(location.pathname) || isPopupOpen("osup") || document.querySelector(".pop-root[data-variant]:not([data-variant=menu])") || document.querySelector(".cf-root.on");

export function showOsPopup(r, kind, st) {
  const out = kind === "out", ts = r.at;
  const h = openPopup({ id: "osup", variant: "sheet", title: out ? "Có bản cập nhật mới" : "Bản cập nhật sắp ra mắt", icon: "cpu", tone: "os",
    html: `<div class="osp" data-os-kind="${kind}">
      <div class="osx-img osp-art" data-img="${esc(r.id)}"><img alt="" src="${drawOsArt()}"></div>
      <span class="osx-tag ${out ? "new" : "soon"}">${out ? "Đã phát hành" : "Sắp ra mắt"}</span>
      <div class="osx-flow"><span class="osx-v"><small>Hiện tại</small><b>${esc(V.showVer(st.cur))}</b></span><i class="osx-arrow" aria-hidden="true">${ICO.arrow}</i><span class="osx-v to"><small>${out ? "Bản mới" : "Sắp tới"}</small><b>${esc(r.ver)}</b></span></div>
      <h3 translate="no">${esc(r.title)}</h3>
      ${r.body ? `<p translate="no">${esc(r.body.length > 220 ? r.body.slice(0, 217) + "…" : r.body)}</p>` : ""}
      ${out ? "" : `<div class="osx-count"><small>Có thể cập nhật sau</small><b class="osp-clock">${left(ts - Date.now())}</b></div>`}
      <div class="osp-acts"><button class="btn ghost" type="button" data-a="later">Để sau</button><button class="btn primary" type="button" data-a="open">${out ? "Mở Nox OS để cập nhật" : "Xem trong Nox OS"}</button></div></div>`,
    onClose: () => { clearInterval(clk); } });
  if (r.hasImg) S.loadOsImage(r.id).then(d => { const el = h.el.querySelector(".osp-art"); if (d && el && el.isConnected) el.innerHTML = `<img alt="" src="${d}">`; });
  const c = h.el.querySelector(".osp-clock"); if (c) clk = setInterval(() => { const ms = ts - Date.now(); if (ms <= 0) { clearInterval(clk); h.close(); check(); } else c.textContent = left(ms); }, 1000);
  h.el.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (!b) return; h.close(); if (b.dataset.a === "open") navigate("/skibos"); });
  return h;
}
function check() {
  if (!booted || busy || !S.store.osrel) return; clearTimeout(timer); clearTimeout(edge);
  const st = V.status(), now = Date.now();
  if (st.soon && st.soon.at - now < 2 ** 30) edge = setTimeout(check, Math.max(500, st.soon.at - now + 400));
  if (quiet()) { timer = setTimeout(check, 4000); return; }
  if (st.available && V.seenState(st.available.id) !== "out") { V.markSeenState(st.available.id, "out"); showOsPopup(st.available, "out", st); }
  else if (st.soon && !V.seenState(st.soon.id)) { V.markSeenState(st.soon.id, "soon"); showOsPopup(st.soon, "soon", st); }
}
export function initOsNotify() {
  S.subscribe(t => { if (t === "osrel") { clearTimeout(timer); timer = setTimeout(check, 700); } });
  document.addEventListener("os-version", () => { clearTimeout(timer); timer = setTimeout(check, 400); });
  document.addEventListener("time-edge", () => { clearTimeout(timer); timer = setTimeout(check, 900); });
  setTimeout(() => { booted = true; check(); }, 2600);
}
