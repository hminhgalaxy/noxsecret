/* Dev · Nox OS: đăng phiên bản cập nhật mới (số phiên bản, ảnh, giờ phát hành, mô tả, danh sách thay đổi).
   Người dùng KHÔNG bị cập nhật tự động: họ thấy thông báo và tự bấm "Cập nhật ngay" trong Nox OS. */
import { esc, fmtTime, toast } from "../../lib/util.js";
import { ICO } from "../../lib/icons.js";
import * as S from "../../lib/store.js";
import { friendly } from "../../lib/messages.js";
import { locked, devCrumb } from "./shared.js";
import { openPopup } from "../../lib/popup.js";
import { armDelete } from "../../lib/ui.js";
import { fileToOsImage } from "../../lib/osimg.js";
import * as V from "../../lib/osver.js";

const toLocal = ms => { if (!ms) return ""; const d = new Date(ms), z = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + "T" + z(d.getHours()) + ":" + z(d.getMinutes()); };
/* gợi ý số phiên bản kế tiếp: tăng số cuối của bản cao nhất (1.00.1 → 1.00.2; 1.0 → 1.00.1) */
export function nextVer() {
  const top = V.releases()[0]; if (!top) return "1.00.1";
  const p = top.ver.split("."); if (p.length < 3) p.push("0"); p[p.length - 1] = String((parseInt(p[p.length - 1], 10) || 0) + 1);
  return p.map((x, i) => (i === 1 && x.length < 2 ? x.padStart(2, "0") : x)).join(".");
}
export function mount(ctx) {
  if (locked(ctx)) return;
  ctx.setPage({ title: "Nox OS", crumbs: devCrumb, sub: "Đăng phiên bản cập nhật mới cho Nox OS. Website không tự cập nhật — người dùng tự bấm cập nhật.", noindex: true });
  ctx.el.innerHTML = `<div class="formcard"><span class="dsec">Phiên bản</span><p class="sub-note">Bản gốc là <b>${esc(V.BASE_VERSION)}</b>. Mỗi bản bạn đăng sẽ hiện ở Nox OS (menu → Hệ thống). Đặt giờ phát hành ở tương lai để báo trước "sắp ra mắt".</p>
    <div class="os-adm" id="osList"></div><div class="form-acts"><button class="btn primary" id="osAdd" type="button">${ICO.plus}Đăng phiên bản mới</button></div></div>`;
  const list = ctx.el.querySelector("#osList");
  const draw = () => {
    const l = V.releases();
    list.innerHTML = l.length ? l.map(r => { const out = V.isOut(r);
      return `<div class="mn-row os-row"><span class="badge mn-tag${out ? "" : " soon"}">${esc(r.ver)}</span><span class="mn-t" translate="no"><b>${esc(r.title)}</b><small>${out ? "Đã phát hành" : "Sắp ra mắt"} · ${esc(fmtTime(r.at || r.ts))}${r.hasImg ? " · có ảnh" : ""}</small></span>
      <button class="btn ghost sm" type="button" data-e="${esc(r.id)}">${ICO.pencil}Sửa</button><button class="ib del" type="button" data-d="${esc(r.id)}" aria-label="Xóa">${ICO.trash}</button></div>`; }).join("")
      : `<div class="statebox sm"><p>Chưa có phiên bản nào. Bấm “Đăng phiên bản mới” để thêm.</p></div>`;
  };
  const edit = r => {
    let img, preview = "";
    const h = openPopup({ id: "osedit", variant: "sheet", title: r ? "Sửa phiên bản " + r.ver : "Phiên bản mới", icon: "cpu", tone: "info",
      html: `<form class="pk-form" id="osf" novalidate>
        <div class="two"><div class="field"><label for="osV">Số phiên bản</label><input id="osV" maxlength="14" autocomplete="off" inputmode="decimal" value="${esc(r ? r.ver : nextVer())}" placeholder="1.00.2"></div>
          <div class="field"><label for="osA">Giờ phát hành</label><input id="osA" type="datetime-local" value="${toLocal(r ? r.at : 0)}"></div></div>
        <span class="field-hint">Để trống giờ = phát hành ngay khi lưu. Giờ ở tương lai = hiện “sắp ra mắt” có đếm ngược.</span>
        <div class="field"><label for="osT">Tiêu đề</label><input id="osT" maxlength="120" autocomplete="off" value="${esc(r ? r.title : "")}" placeholder="Ví dụ: Nox OS 1.00.2 — Nhiệm vụ & Nox Coin"></div>
        <div class="field"><label for="osB">Mô tả</label><textarea id="osB" rows="3" maxlength="2000" placeholder="Bản này có gì mới…">${esc(r ? r.body : "")}</textarea></div>
        <div class="field"><label for="osC">Danh sách thay đổi (mỗi dòng một ý)</label><textarea id="osC" rows="4" maxlength="2000" placeholder="Thêm mục Nhiệm vụ&#10;Sửa lỗi hiển thị">${esc(r ? r.changes : "")}</textarea></div>
        <div class="field"><span class="lbl">Ảnh minh họa (không bắt buộc)</span><div class="os-imgpick"><div class="os-imgprev" id="osP"></div><div class="os-imgbtns"><label class="btn ghost sm">${ICO.image || ICO.plus}Chọn ảnh<input id="osI" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label><button class="btn ghost sm" type="button" id="osIx" hidden>Bỏ ảnh</button></div></div></div>
        <p class="form-error" id="osX" role="alert"></p><div class="form-acts"><button class="btn ghost" type="button" id="osC2">Hủy</button><button class="btn primary" type="submit">${ICO.check}Lưu</button></div></form>` });
    const f = h.el.querySelector("#osf"), prev = f.querySelector("#osP"), rm = f.querySelector("#osIx");
    const paint = () => { prev.innerHTML = preview ? `<img alt="" src="${preview}">` : `<small>${r && r.hasImg && img === undefined ? "Đang dùng ảnh đã lưu" : "Chưa có ảnh"}</small>`; rm.hidden = !(preview || (r && r.hasImg && img === undefined)); };
    if (r && r.hasImg) S.loadOsImage(r.id).then(d => { if (img === undefined && d) { preview = d; paint(); } }); paint();
    f.querySelector("#osI").addEventListener("change", async e => { const file = e.target.files[0]; if (!file) return; const er = f.querySelector("#osX"); er.textContent = "";
      try { img = await fileToOsImage(file); preview = img; paint(); } catch (x) { er.textContent = x.message || "Không đọc được ảnh."; } e.target.value = ""; });
    rm.addEventListener("click", () => { img = ""; preview = ""; paint(); });
    f.querySelector("#osC2").addEventListener("click", () => h.close());
    f.addEventListener("submit", async e => { e.preventDefault(); const er = f.querySelector("#osX"); er.textContent = "";
      const av = f.querySelector("#osA").value, at = av ? new Date(av).getTime() : 0;
      try { const id = await S.saveOsRelease(r && r.id, { ver: f.querySelector("#osV").value, title: f.querySelector("#osT").value, body: f.querySelector("#osB").value, changes: f.querySelector("#osC").value, at, img });
        if (r) S.forgetOsImage(r.id); S.forgetOsImage(id); toast("Đã lưu phiên bản."); h.close(); } catch (x) { er.textContent = friendly(x); } });
  };
  ctx.el.querySelector("#osAdd").onclick = () => edit(null);
  list.addEventListener("click", e => { const b = e.target.closest("[data-e],[data-d]"); if (!b) return;
    if (b.dataset.e) edit(S.store.osrel.find(x => x.id === b.dataset.e));
    else armDelete(b, () => S.deleteOsRelease(b.dataset.d).then(() => toast("Đã xóa.")).catch(x => toast(friendly(x), "err")), { title: "Xóa phiên bản này?", message: "Phiên bản sẽ biến mất khỏi Nox OS của mọi người (máy đã cập nhật vẫn giữ số phiên bản của mình).", kind: "delete" }); });
  draw();
  return S.subscribe(t => { if (t === "osrel") draw(); });
}
