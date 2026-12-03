/* Nox OS: nơi DUY NHẤT để cập nhật website — có ở cả giao diện thường và Nox Liquid.
   Hiện phiên bản đang dùng → bản mới (số, ảnh, thời gian phát hành, mô tả, danh sách thay đổi). Bản chưa tới giờ phát hành hiện "sắp ra mắt" kèm đếm ngược.
   Website không tự đổi khi bạn vào: chỉ khi bấm "Cập nhật ngay" thì phiên bản đã cài (lưu cookie) mới đổi. */
import { toast, esc, fmtTime, pad } from "../lib/util.js";
import { ICO } from "../lib/icons.js";
import * as S from "../lib/store.js";
import { bodyHTML } from "../lib/news.js";
import * as V from "../lib/osver.js";

/* Bản 1.0 (gốc) nằm sẵn trong mã: ai cũng đã có, hiện ở cuối lịch sử phiên bản */
const BASE = { id: "base", ver: V.BASE_VERSION, title: "Nox OS 1.0", at: Date.parse("2026-11-27T00:00:00+07:00"), body: "Bản đầu tiên của Nox OS: Nox Liquid (kính lỏng theo phong cách Liquid Glass), tùy chỉnh bố cục, Danh mục nổi, Nox AI kéo thả và nhạc riêng.", changes: "Kính trong suốt có viền sáng mảnh, bóng đổ mềm\nNút phồng lên và sáng lên khi chạm\nKéo thanh trắng ở mép mỗi phần để kéo dài hoặc thu ngắn\nDanh mục nổi: kéo đi đâu cũng được, ẩn hoặc thu nhỏ\nNox AI kéo thả, thu nhỏ thành chấm\nNhà phát triển có thể thêm nhạc và hình nền riêng cho Nox Liquid", hasImg: false, base: true };
const left = ms => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return (d ? d + "d " : "") + pad(h) + ":" + pad(m) + ":" + pad(s % 60); };
const lines = t => String(t || "").split(/\r?\n/).map(x => x.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);

export function mount(ctx) {
  ctx.setPage({ title: "Nox OS", sub: "Cập nhật website tại đây — website không tự cập nhật khi bạn truy cập.", noindex: true });
  let timer = 0, tick = 0, running = false, imgs = {};
  const card = (r, kind, st) => {
    const out = kind === "out", ch = lines(r.changes);
    return `<section class="osx-up osx-card lq-card" data-k="${kind}" data-id="${esc(r.id)}">
      <div class="osx-up-top"><span class="osx-tag ${out ? "new" : "soon"}">${out ? "Có bản cập nhật" : "Sắp ra mắt"}</span><span class="osx-when">${ICO.clock}<time>${esc(fmtTime(r.at || r.ts))}</time></span></div>
      <div class="osx-flow"><span class="osx-v"><small>Hiện tại</small><b>${esc(V.showVer(st.cur))}</b></span><i class="osx-arrow" aria-hidden="true">${ICO.arrow}</i><span class="osx-v to"><small>${out ? "Bản mới" : "Sắp tới"}</small><b>${esc(r.ver)}</b></span></div>
      ${r.hasImg ? `<div class="osx-img" data-img="${esc(r.id)}"><span class="ld-spin" aria-hidden="true"></span></div>` : ""}
      <h3 translate="no">${esc(r.title)}</h3>
      ${r.body ? `<div class="osx-body" translate="no">${bodyHTML(r.body)}</div>` : ""}
      ${ch.length ? `<h4>Cập nhật này có gì?</h4><ul class="osx-list" translate="no">${ch.map(x => `<li>${ICO.check}<span>${esc(x)}</span></li>`).join("")}</ul>` : ""}
      ${out ? `<button class="btn primary lg osx-go" type="button" data-ver="${esc(r.ver)}">Cập nhật ngay</button>
        <div class="osx-prog" aria-live="polite"><b>Đang chuẩn bị…</b><div class="osx-bar"><i></i></div><small>Vui lòng giữ trang mở. Quá trình chỉ mất vài giây.</small></div>`
        : `<div class="osx-count"><small>Có thể cập nhật sau</small><b class="osx-clock" data-at="${r.at}">${left(r.at - Date.now())}</b></div>`}
    </section>`;
  };
  const hist = st => {
    const all = V.releases().filter(r => V.isOut(r)).concat([BASE]);
    return `<section class="osx-card lq-card osx-hist"><h3>Lịch sử phiên bản</h3><ul>${all.map(r => { const ins = V.cmpVer(st.cur, r.ver) >= 0;
      return `<li><span class="osx-hv">${esc(r.ver)}</span><span class="osx-hm"><b translate="no">${esc(r.title)}</b><small>${esc(fmtTime(r.at || r.ts))}</small></span><span class="osx-hs${ins ? " ok" : ""}">${ins ? ICO.check + "Đã cài" : "Chưa cài"}</span></li>`; }).join("")}</ul></section>`;
  };
  const draw = async () => {
    const st = V.status(), { drawOsArt } = await import("../lib/liquid/os-art.js"); if (!ctx.isCurrent()) return;
    const state = st.available ? "new" : st.soon ? "soon" : "ok";
    ctx.el.innerHTML = `<div class="osx">
      <section class="osx-hero osx-card lq-card"><img class="osx-art" alt="" src="${drawOsArt()}" width="960" height="600"><h2>Nox OS</h2>
        <div class="osx-ver"><span>Phiên bản hiện tại</span> <b>${esc(V.showVer(st.cur))}</b></div>
        <div class="osx-state ${state}"><i></i><span>${state === "new" ? "Có bản cập nhật mới" : state === "soon" ? "Bản cập nhật mới sắp ra mắt" : "Bạn đang dùng bản mới nhất"}</span></div></section>
      ${st.available ? card(st.available, "out", st) : ""}${st.soon ? card(st.soon, "soon", st) : ""}${hist(st)}</div>`;
    ctx.el.querySelectorAll("[data-img]").forEach(async el => { const id = el.dataset.img; if (!imgs[id]) imgs[id] = await S.loadOsImage(id); if (!el.isConnected) return; el.innerHTML = imgs[id] ? `<img alt="" src="${imgs[id]}">` : ""; el.classList.toggle("empty", !imgs[id]); });
    const go = ctx.el.querySelector(".osx-go"); if (go) go.addEventListener("click", () => run(go));
    clearInterval(tick); const clk = ctx.el.querySelector(".osx-clock");
    if (clk) tick = setInterval(() => { const ms = Number(clk.dataset.at) - Date.now(); if (ms <= 0) { clearInterval(tick); if (!running) draw(); } else clk.textContent = left(ms); }, 1000);
  };
  const run = btn => {
    if (running) return; running = true; btn.disabled = true; btn.textContent = "Đang cập nhật…";
    const prog = ctx.el.querySelector(".osx-prog"), bar = prog.querySelector(".osx-bar i"), t = prog.querySelector("b"), ver = btn.dataset.ver; prog.classList.add("on");
    const steps = [[0, "Đang tải xuống…"], [48, "Đang xác minh…"], [68, "Đang cài đặt…"], [92, "Đang khởi động lại giao diện…"]]; let p = 0;
    timer = setInterval(() => {
      p = Math.min(100, p + (p < 48 ? 3.2 : p < 68 ? 2 : 1.6)); bar.style.width = p + "%"; const s = steps.filter(x => p >= x[0]).pop(); t.textContent = s ? s[1] : "";
      if (p >= 100) { clearInterval(timer); timer = 0; V.install(ver); running = false; t.textContent = "Hoàn tất!"; toast("Nox OS đã cập nhật.", "ok"); setTimeout(draw, 700); }
    }, 90);
  };
  draw();
  const redraw = () => { if (!running) draw(); };
  const off = S.subscribe(t => { if (t === "osrel") redraw(); });
  document.addEventListener("lq-ready", redraw); document.addEventListener("lq-stop", redraw);
  return () => { clearInterval(timer); clearInterval(tick); off(); document.removeEventListener("lq-ready", redraw); document.removeEventListener("lq-stop", redraw); };
}
