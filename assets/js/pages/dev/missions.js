/* Dev · Nhiệm vụ: tạo / sửa / bật tắt / xóa nhiệm vụ nhận Nox Coin, hoặc nạp sẵn bộ nhiệm vụ mặc định. */
import { esc, toast } from "../../lib/util.js";
import { ICO } from "../../lib/icons.js";
import { friendly } from "../../lib/messages.js";
import { locked, devCrumb } from "./shared.js";
import { openPopup } from "../../lib/popup.js";
import { armDelete } from "../../lib/ui.js";
import "../../lib/shop.js";
import * as M from "../../lib/missions.js";

const opts = (o, cur) => Object.keys(o).map(k => `<option value="${k}"${k === cur ? " selected" : ""}>${esc(o[k])}</option>`).join("");
export function mount(ctx) {
  if (locked(ctx)) return; M.startMissions();
  ctx.setPage({ title: "Nhiệm vụ", crumbs: devCrumb, sub: "Tạo nhiệm vụ để người dùng nhận Nox Coin (thay cho nạp tiền).", noindex: true });
  ctx.el.innerHTML = `<div class="formcard"><span class="dsec">Danh sách nhiệm vụ</span><p class="sub-note">Phần thưởng từ 1 đến 10.000 Nox Coin. Chu kỳ “hằng ngày” nhận lại sau 20 giờ, “hằng tuần” sau 6,5 ngày, “một lần” chỉ nhận một lần duy nhất.</p>
    <div class="ms-adm" id="msList"></div><div class="form-acts"><button class="btn primary" id="msAdd" type="button">${ICO.plus}Thêm nhiệm vụ</button><button class="btn ghost" id="msSeed" type="button">${ICO.star}Nạp thêm nhiệm vụ mẫu</button></div></div>`;
  const list = ctx.el.querySelector("#msList");
  const draw = () => { if (!M.MS.loaded) { list.innerHTML = `<div class="ld-row"><span class="ld-spin"></span><span>Đang tải…</span></div>`; return; } const l = M.MS.missions || [];
    list.innerHTML = l.length ? l.map(m => `<div class="mn-row ms-row"><span class="badge mn-tag${m.on ? "" : " soon"}">+${esc(String(m.reward))}</span><span class="mn-t${m.on ? "" : " off"}" translate="no"><b>${esc(m.title)}</b><small>${esc(M.PERIODS[m.period])} · ${esc(M.CHECKS[m.check])}${m.on ? "" : " · đang tắt"}</small></span>
      <button class="btn ghost sm" type="button" data-e="${esc(m.id)}">${ICO.pencil}Sửa</button><button class="ib del" type="button" data-d="${esc(m.id)}" aria-label="Xóa">${ICO.trash}</button></div>`).join("")
      : `<div class="statebox sm"><p>Chưa có nhiệm vụ nào. Bấm “Nạp thêm nhiệm vụ mẫu” để có sẵn các nhiệm vụ phổ biến.</p></div>`; };
  const edit = m => {
    const h = openPopup({ id: "msedit", variant: "sheet", title: m ? "Sửa nhiệm vụ" : "Nhiệm vụ mới", icon: "star", tone: "info",
      html: `<form class="pk-form" id="msf" novalidate>
        <div class="field"><label for="msT">Tên nhiệm vụ</label><input id="msT" maxlength="80" autocomplete="off" value="${esc(m ? m.title : "")}" placeholder="Ví dụ: Điểm danh hằng ngày"></div>
        <div class="field"><label for="msD">Mô tả</label><textarea id="msD" rows="2" maxlength="300">${esc(m ? m.desc : "")}</textarea></div>
        <div class="two"><div class="field"><label for="msR">Phần thưởng (Nox Coin)</label><input id="msR" inputmode="numeric" maxlength="5" value="${esc(String(m ? m.reward : 10))}"></div>
          <div class="field"><label for="msP">Chu kỳ nhận</label><select id="msP">${opts(M.PERIODS, m ? m.period : "daily")}</select></div></div>
        <div class="field"><label for="msC">Điều kiện</label><select id="msC">${opts(M.CHECKS, m ? m.check : "none")}</select></div>
        <div class="field"><label for="msK">Liên kết khi chưa đủ điều kiện (không bắt buộc)</label><input id="msK" maxlength="200" autocomplete="off" value="${esc(m ? m.link : "")}" placeholder="/shop"></div>
        <div class="switch-row"><span>Đang bật<small class="sw-sub">Tắt thì nhiệm vụ biến mất khỏi trang Nhiệm vụ của mọi người.</small></span><label class="sw"><input type="checkbox" id="msO" aria-label="Đang bật"${!m || m.on ? " checked" : ""}><i></i></label></div>
        <p class="form-error" id="msX" role="alert"></p><div class="form-acts"><button class="btn ghost" type="button" id="msN">Hủy</button><button class="btn primary" type="submit">${ICO.check}Lưu</button></div></form>` });
    const f = h.el.querySelector("#msf"); f.querySelector("#msN").onclick = () => h.close();
    f.addEventListener("submit", async e => { e.preventDefault(); const er = f.querySelector("#msX"); er.textContent = "";
      try { await M.saveMission(m && m.id, { title: f.querySelector("#msT").value, desc: f.querySelector("#msD").value, reward: f.querySelector("#msR").value, period: f.querySelector("#msP").value, check: f.querySelector("#msC").value, link: f.querySelector("#msK").value, on: f.querySelector("#msO").checked, icon: m && m.icon });
        toast("Đã lưu nhiệm vụ."); h.close(); } catch (x) { er.textContent = friendly(x); } });
  };
  ctx.el.querySelector("#msAdd").onclick = () => edit(null);
  ctx.el.querySelector("#msSeed").onclick = async () => { try { const n = await M.seedDefaults(); toast(n ? "Đã nạp thêm " + n + " nhiệm vụ mẫu." : "Đã có đủ nhiệm vụ mẫu rồi."); } catch (x) { toast(friendly(x), "err"); } };
  list.addEventListener("click", e => { const b = e.target.closest("[data-e],[data-d]"); if (!b) return;
    if (b.dataset.e) edit((M.MS.missions || []).find(x => x.id === b.dataset.e));
    else armDelete(b, () => M.deleteMission(b.dataset.d).then(() => toast("Đã xóa.")).catch(x => toast(friendly(x), "err")), { title: "Xóa nhiệm vụ này?", message: "Nhiệm vụ biến mất khỏi trang Nhiệm vụ. Coin người dùng đã nhận vẫn giữ nguyên.", kind: "delete" }); });
  draw(); return M.subscribeMissions(draw);
}
