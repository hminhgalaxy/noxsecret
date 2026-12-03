/* Ví Nox Coin: số dư, lối vào Nhiệm vụ, lịch sử giao dịch. */
import { esc, fmtTime } from "../../lib/util.js";
import { session } from "../../lib/auth.js";
import { ICO } from "../../lib/icons.js";
import { shop, subscribeShop, balance, loadWalletInfo, coin, signedCoin, canUseWallet, startShop } from "../../lib/shop.js";

const TYPE = { mission: ["Nhiệm vụ", "gift"], purchase: ["Mua hàng", "bag"], refund: ["Hoàn coin", "back"], adjust: ["Điều chỉnh", "pencil"] };
export function mount(ctx) {
  startShop();
  ctx.setPage({ title: "Ví của tôi", sub: "Số dư Nox Coin và lịch sử giao dịch.", noindex: true, crumbs: [{ label: "Cửa hàng", href: "/shop" }] });
  ctx.el.innerHTML = `<section class="wl-card" aria-label="Số dư"><div class="wl-bal"><small>Số dư khả dụng</small><b id="wlB">…</b></div>
      <div class="wl-acts"><a class="btn primary" id="wlMs" href="/missions" data-link>${ICO.gift}Làm nhiệm vụ</a><a class="btn ghost" href="/orders">${ICO.receipt}Lịch sử mua hàng</a><a class="btn soft" href="/shop">${ICO.bag}Cửa hàng</a></div>
      <p class="wl-min" id="wlM">Nox Coin kiếm được từ Nhiệm vụ và dùng để mua hàng trong cửa hàng.</p></section>
    <section class="wl-hist" aria-labelledby="wlH"><h2 id="wlH">Lịch sử giao dịch</h2><div id="wlL" class="wl-list"><div class="ld-row"><span class="ld-spin" aria-hidden="true"></span><span>Đang tải…</span></div></div></section>`;
  const $ = s => ctx.el.querySelector(s);
  ctx.el.addEventListener("click", e => { const x = e.target.closest("[data-order]"); if (x) ctx.navigate("/orders?o=" + encodeURIComponent(x.dataset.order)); });
  const drawBal = () => { $("#wlB").textContent = shop.wallet ? coin(balance()) : "…"; };
  const drawList = () => {
    const L = shop.txs; if (L === null) return;
    $("#wlL").innerHTML = L.length ? L.map(t => { const [lab, ic] = TYPE[t.type] || ["Giao dịch", "tag"];
      return `<div class="tx ${t.amount >= 0 ? "in" : "out"}"${t.type === "purchase" && t.ref ? ` data-order="${esc(t.ref)}" tabindex="0" role="link"` : ""}><span class="tx-ico">${ICO[ic] || ICO.tag}</span><div class="tx-main"><b>${lab}</b><small translate="no">${esc(t.note || "")}</small></div><div class="tx-amt"><b>${signedCoin(t.amount)}</b><small>${esc(fmtTime(t.ts))}</small></div></div>`; })
      : `<div class="statebox sm">${ICO.wallet}<p>Chưa có giao dịch nào. Hãy làm nhiệm vụ để nhận Nox Coin đầu tiên.</p></div>`;
  };
  drawBal(); drawList();
  if (!canUseWallet()) $("#wlM").textContent = "Hãy xác minh email để dùng ví.";
  else loadWalletInfo().catch(e => { const m = $("#wlM"); if (m && e && e.message) m.innerHTML = session.isDev ? esc(e.message) + ` <a href="/dev/connect" data-link>Mở Kết nối máy chủ</a>` : esc(e.message); });
  const off = subscribeShop(t => { if (t === "wallet") drawBal(); else if (t === "txs") drawList(); });
  return () => off();
}
