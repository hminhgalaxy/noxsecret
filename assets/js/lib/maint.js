/* Chế độ bảo trì: khách thấy màn hình bảo trì có đếm ngược; quản trị viên và trang đăng nhập không bị chặn.
   Hai nguồn: (1) DEV bật tay (nox_maintenance) · (2) bảo trì TỰ ĐỘNG theo giờ DEV đã báo (thông báo bảo trì có công tắc "Tự động") —
   tới giờ bắt đầu web tự khóa, tới giờ kết thúc tự mở lại, không cần ai bấm. */
import { $, pad } from "./util.js";
import { store, autoCloseMaintenance, scheduledMaint, nextMaintEdge, subscribe } from "./store.js";
import { session } from "./auth.js";

let timer = null, firstSeen = 0, edgeT = 0;
const until = m => { if (m.until) return Number(m.until); const b = Number(m.ts) || 0; if (b) return b + 60000; if (!firstSeen) firstSeen = Date.now(); return firstSeen + 60000; };
const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ":" : "") + pad(m) + ":" + pad(s % 60); };
export const resetMaintClock = () => { firstSeen = 0; };
/* Hẹn đúng giây tới mốc bắt đầu/kết thúc kế tiếp để tự khóa / tự mở (setTimeout tối đa ~24 ngày → hẹn lại nếu xa hơn) */
function armEdge() {
  clearTimeout(edgeT); edgeT = 0; const t = nextMaintEdge(); if (!t) return;
  edgeT = setTimeout(() => { applyMaint(); document.dispatchEvent(new CustomEvent("time-edge")); }, Math.min(2 ** 30, Math.max(250, t - Date.now() + 120)));
}
export function currentMaint() {
  const m = store.maint; let on = !!(m && m.enabled), end = 0, begin = 0, auto = null;
  if (on) { end = until(m); begin = Number(m.ts) || firstSeen || end - 60000; if (Date.now() >= end) { autoCloseMaintenance(); on = false; } }
  const sc = scheduledMaint();
  if (sc && (!on || sc.end > end)) { on = true; end = sc.end; begin = sc.start; auto = sc; }
  return { on, end, begin, auto };
}
export function applyMaint() {
  const { on, end, begin, auto } = currentMaint();
  const onAuthPage = /^\/(login|register|forgot-password)(\/|$)/.test(location.pathname);
  session.maintOn = on; /* Tài khoản dev không đăng xuất được khi đang bảo trì (xem signOut) */
  const show = on && !session.isDev && !onAuthPage;
  $("#maint").classList.toggle("on", show);
  const msg = $("#maintMsg"); if (msg) msg.textContent = auto && auto.body ? auto.body.slice(0, 220) : "Website đang được nâng cấp. Bạn vui lòng quay lại sau ít phút nhé.";
  const ttl = $("#maint h2"); if (ttl) ttl.textContent = auto && auto.title ? auto.title.slice(0, 80) : "Đang bảo trì";
  if (timer) { clearInterval(timer); timer = null; }
  if (show) {
    const total = Math.max(1000, end - begin);
    const tick = () => { const left = end - Date.now(); $("#mntClock").textContent = fmt(left); $("#mntBar").style.width = (Math.max(0, Math.min(1, left / total)) * 100).toFixed(1) + "%"; if (left <= 0) { clearInterval(timer); timer = null; applyMaint(); document.dispatchEvent(new CustomEvent("time-edge")); } };
    tick(); timer = setInterval(tick, 250); document.body.classList.add("locked");
  } else if (!$("#mdNotice").classList.contains("on") && !$("#side").classList.contains("open")) document.body.classList.remove("locked");
  armEdge();
}
subscribe(t => { if (t === "maintnotes") applyMaint(); });
