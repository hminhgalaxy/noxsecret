/* Nhiệm vụ: làm việc đơn giản để nhận Nox Coin (thay cho nạp tiền). Mỗi nhiệm vụ có chu kỳ (hằng ngày / tuần / một lần), điều kiện và phần thưởng.
   Giao diện dùng chung cho kiểu thường và Nox Liquid (thẻ kính). */
import { esc, toast, pad } from "../lib/util.js";
import { ICO } from "../lib/icons.js";
import "../lib/auth.js";
import { shop, subscribeShop, balance, startShop, coin } from "../lib/shop.js";
import * as M from "../lib/missions.js";
import { friendly } from "../lib/messages.js";

const left = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return pad(h) + ":" + pad(m) + ":" + pad(s % 60); };
export function mount(ctx) {
  startShop(); M.startMissions();
  ctx.setPage({ title: "Nhiệm vụ", sub: "Hoàn thành nhiệm vụ để nhận Nox Coin và mua sắm trong cửa hàng.", noindex: true });
  ctx.el.innerHTML = `<div class="msx"><section class="msx-bal msx-card lq-card" aria-label="Số dư"><span class="msx-coin" aria-hidden="true">${ICO.coin || ICO.wallet}</span><div class="msx-balt"><small>Số dư Nox Coin</small><b id="msB">…</b></div>
      <a class="btn ghost sm" href="/shop">${ICO.bag}Cửa hàng</a></section>
    <div class="msx-sum" id="msS"></div><div class="msx-list" id="msL"><div class="ld-row"><span class="ld-spin" aria-hidden="true"></span><span>Đang tải…</span></div></div></div>`;
  const $ = s => ctx.el.querySelector(s); let tick = 0, busy = "";
  const draw = () => {
    $("#msB").textContent = shop.wallet ? coin(balance()) : "…";
    if (!M.MS.loaded || M.MS.claims === null) return; const L = M.list(), now = Date.now();
    const ready = L.filter(m => M.state(m, now).s === "ready"), total = ready.reduce((s, m) => s + m.reward, 0);
    $("#msS").innerHTML = L.length ? (ready.length ? `<span class="msx-pill ok">${ICO.gift || ICO.star}${ready.length} nhiệm vụ có thể nhận · +${coin(total)}</span>` : `<span class="msx-pill">${ICO.checkCircle}Bạn đã nhận hết quà lúc này. Quay lại sau nhé!</span>`) : "";
    const GROUPS = [["ready", "Có thể nhận"], ["locked", "Chưa đủ điều kiện"], ["wait", "Đang chờ nhận lại"], ["done", "Đã nhận"]], card = m => { const st = M.state(m, now), ic = ICO[m.icon] || ICO.star;
      const act = st.s === "ready" ? `<button class="btn primary sm msx-go" type="button" data-id="${esc(m.id)}"${busy === m.id ? " disabled" : ""}>${busy === m.id ? "Đang nhận…" : "Nhận " + coin(m.reward)}</button>`
        : st.s === "wait" ? `<span class="msx-wait" data-at="${now + st.left}">${ICO.clock}<b>${left(st.left)}</b></span>`
        : st.s === "done" ? `<span class="msx-done">${ICO.check}Đã nhận</span>`
        : `<a class="btn ghost sm" href="${esc(st.fix || m.link || "/shop")}">${esc(st.why || "Chưa đủ điều kiện")}</a>`;
      return `<article class="msx-card lq-card msx-st-${st.s}" data-id="${esc(m.id)}"><span class="msx-ico" aria-hidden="true">${ic}</span>
        <div class="msx-main"><div class="msx-top"><h3 translate="no">${esc(m.title)}</h3><span class="msx-per">${esc(M.PERIODS[m.period])}</span></div>${m.desc ? `<p translate="no">${esc(m.desc)}</p>` : ""}
          <div class="msx-foot"><span class="msx-rew">+${esc(coin(m.reward))}</span>${act}</div></div></article>`; };
    /* nhiều nhiệm vụ → chia nhóm theo trạng thái (có thể nhận đứng đầu); ít hơn 6 nhiệm vụ thì giữ một danh sách */
    const by = k => L.filter(m => M.state(m, now).s === k);
    $("#msL").innerHTML = L.length ? (L.length < 6 ? L.map(card).join("") : GROUPS.map(([k, t]) => { const g = by(k); return g.length ? `<h2 class="msx-h">${esc(t)} <span>${g.length}</span></h2>${g.map(card).join("")}` : ""; }).join(""))
      : `<div class="statebox">${ICO.star}<p>Chưa có nhiệm vụ nào. Quản trị viên sẽ sớm thêm nhiệm vụ mới.</p></div>`;
  };
  ctx.el.addEventListener("click", async e => { const b = e.target.closest(".msx-go"); if (!b || busy) return; busy = b.dataset.id; draw();
    try { const r = await M.claim(busy); toast("Đã nhận +" + coin(r.reward) + ".", "ok"); } catch (x) { toast(friendly(x), "err"); } busy = ""; draw(); });
  draw();
  tick = setInterval(() => { ctx.el.querySelectorAll(".msx-wait").forEach(el => { const ms = Number(el.dataset.at) - Date.now(); if (ms <= 0) draw(); else el.querySelector("b").textContent = left(ms); }); }, 1000);
  const o1 = subscribeShop(t => { if (t === "wallet" || t === "orders") draw(); }), o2 = M.subscribeMissions(draw);
  return () => { clearInterval(tick); o1(); o2(); };
}
