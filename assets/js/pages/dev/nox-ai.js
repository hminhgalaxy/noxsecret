/* Dev › Nox AI: chỉnh ngoại hình giọt nước Nox AI cho cả website (màu, độ bão hòa, quầng sáng, cỡ, mắt, nụ cười, hiệu ứng khi suy nghĩ và khi vui).
   Lưu thành một chuỗi JSON ngắn ở nox_theme/aiLook — ai cũng đọc được, chỉ dev ghi được (xem database.rules.json). Xem trước dùng đúng hình và CSS của nút thật. */
import { esc, toast } from "../../lib/util.js";
import * as S from "../../lib/store.js";
import { friendly } from "../../lib/messages.js";
import { locked, devCrumb } from "./shared.js";
import { DEF, OPT, LABEL, parse, stringify, applyLook } from "../../lib/ailook.js";
import { dropInner } from "../../lib/skdrop.js";

const PRESETS = [["Nước biển", 205, 90], ["Bạc hà", 165, 70], ["Xanh lá", 130, 65], ["Vàng nắng", 45, 95], ["Cam", 24, 95], ["Hồng", 330, 80], ["Tím", 270, 70], ["Đỏ", 355, 80]];
const STATES = [["idle", "Chờ"], ["wave", "Chào"], ["think", "Suy nghĩ"], ["talk", "Nói"], ["happy", "Vui"]];
const seg = (key, label) => `<div class="np-row"><span class="np-l">${esc(label)}</span><div class="seg np-seg" role="radiogroup" aria-label="${esc(label)}" data-k="${key}">${OPT[key].map(v => `<button type="button" role="radio" data-v="${v}">${esc(LABEL[key][v])}</button>`).join("")}</div></div>`;
const rng = (id, label, min, max) => `<div class="rng-row"><div class="rng-top"><label for="${id}">${esc(label)}</label><output id="${id}V" translate="no"></output></div><input class="rng" type="range" id="${id}" min="${min}" max="${max}" step="1"></div>`;

export function mount(ctx) {
  if (locked(ctx)) return;
  ctx.setPage({ title: "Nox AI", crumbs: devCrumb, sub: "Chỉnh ngoại hình giọt nước Nox AI cho cả website.", noindex: true });
  ctx.el.innerHTML = `<div class="formcard"><span class="dsec">Xem trước</span>
      <div class="skd skd-prev" id="npPrev" data-st="idle" translate="no"><div class="sk-fig" aria-hidden="true">${dropInner("p")}</div></div>
      <div class="seg np-states" id="npSt" role="group" aria-label="Trạng thái xem trước">${STATES.map(([v, l]) => `<button type="button" data-st="${v}">${esc(l)}</button>`).join("")}</div>
      <p class="muted" style="font-size:13px">Bấm các trạng thái để xem Nox AI đang chờ, chào, suy nghĩ, nói hoặc vui. Người dùng thấy đúng như vậy ở góc màn hình.</p></div>
    <div class="formcard"><span class="dsec">Màu sắc</span>
      <div class="np-sw" id="npPre" role="group" aria-label="Màu có sẵn">${PRESETS.map(([n, h, s], i) => `<button type="button" class="np-dot" data-i="${i}" title="${esc(n)}" aria-label="${esc(n)}" style="--h:${h};--s:${s}%"></button>`).join("")}</div>
      ${rng("npH", "Sắc màu", 0, 360)}${rng("npS", "Độ đậm màu", 30, 100)}
      <div class="switch-row"><span>Quầng sáng quanh giọt</span><label class="sw"><input type="checkbox" id="npG" aria-label="Quầng sáng quanh giọt"><i></i></label></div></div>
    <div class="formcard"><span class="dsec">Hình dáng</span>
      ${seg("k", "Cỡ")}${seg("eyes", "Mắt")}${seg("smile", "Nụ cười")}
      <div class="switch-row"><span>Nảy nhẹ và nhìn quanh khi chờ</span><label class="sw"><input type="checkbox" id="npI" aria-label="Nảy nhẹ và nhìn quanh khi chờ"><i></i></label></div></div>
    <div class="formcard"><span class="dsec">Hiệu ứng</span>
      ${seg("think", "Khi suy nghĩ")}${seg("happy", "Khi vui")}</div>
    <div class="formcard"><div class="status"><span class="dot" id="npDot"></span><span id="npStat"></span></div>
      <div class="acts"><button class="btn primary" id="npSave" type="button">Lưu cho cả website</button><button class="btn ghost" id="npReset" type="button">Về mặc định</button></div>
      <p class="form-error" id="npErr" role="alert"></p></div>`;
  const $ = s => ctx.el.querySelector(s), $$ = s => [...ctx.el.querySelectorAll(s)];
  let look = parse(S.store.theme && S.store.theme.aiLook), saved = stringify(look), timer = 0;
  const prev = $("#npPrev");
  const setSt = st => { clearTimeout(timer); prev.dataset.st = st; $$("#npSt button").forEach(b => b.classList.toggle("on", b.dataset.st === st)); if (st !== "idle") timer = setTimeout(() => setSt("idle"), st === "wave" ? 2200 : st === "happy" ? 2600 : 4200); };
  const draw = () => {
    applyLook(prev, look);
    $("#npH").value = look.h; $("#npS").value = look.s; $("#npG").checked = !!look.g; $("#npI").checked = !!look.idle;
    for (const [id, min, max] of [["npH", 0, 360], ["npS", 30, 100]]) { const r = $("#" + id); r.style.setProperty("--p", ((r.value - min) / (max - min) * 100) + "%"); $("#" + id + "V").textContent = r.value + (id === "npH" ? "°" : "%"); }
    $$(".np-seg").forEach(g => g.querySelectorAll("button").forEach(b => { const on = String(look[g.dataset.k]) === b.dataset.v; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); }));
    $$("#npPre .np-dot").forEach(b => { const [, h, s] = PRESETS[+b.dataset.i]; b.classList.toggle("on", look.h === h && look.s === s); });
    const dirty = stringify(look) !== saved; $("#npDot").className = "dot" + (dirty ? "" : " ok");
    $("#npStat").textContent = dirty ? "Có thay đổi chưa lưu" : (S.store.theme && S.store.theme.aiLook ? "Đang dùng ngoại hình đã lưu" : "Đang dùng ngoại hình mặc định"); $("#npSave").disabled = !dirty;
  };
  const set = patch => { look = parse(Object.assign({}, look, patch)); draw(); };
  $("#npH").addEventListener("input", e => set({ h: +e.target.value })); $("#npS").addEventListener("input", e => set({ s: +e.target.value }));
  $("#npG").addEventListener("change", e => set({ g: e.target.checked ? 1 : 0 })); $("#npI").addEventListener("change", e => set({ idle: e.target.checked ? 1 : 0 }));
  $("#npPre").addEventListener("click", e => { const b = e.target.closest(".np-dot"); if (!b) return; const [, h, s] = PRESETS[+b.dataset.i]; set({ h, s }); });
  ctx.el.addEventListener("click", e => {
    const b = e.target.closest(".np-seg button"); if (b) { const k = b.parentElement.dataset.k; set({ [k]: b.dataset.v }); if (k === "think") setSt("think"); else if (k === "happy") setSt("happy"); return; }
    const st = e.target.closest("#npSt button"); if (st) setSt(st.dataset.st);
  });
  $("#npReset").onclick = () => { look = parse(DEF); draw(); };
  $("#npSave").onclick = () => {
    const b = $("#npSave"); b.disabled = true; $("#npErr").textContent = ""; const v = stringify(look);
    S.setTheme({ aiLook: v }).then(() => { saved = v; draw(); toast("Đã lưu ngoại hình Nox AI."); setSt("happy"); }).catch(x => { $("#npErr").textContent = friendly(x); draw(); });
  };
  /* nếu dev khác vừa lưu / dữ liệu về muộn và mình chưa sửa gì → theo bản mới nhất */
  const off = S.subscribe(t => { if (t !== "theme") return; const now = parse(S.store.theme && S.store.theme.aiLook), clean = stringify(look) === saved; saved = stringify(now); if (clean) look = now; draw(); });
  draw(); setSt("idle");
  setTimeout(() => document.dispatchEvent(new CustomEvent("prefs-change")), 60); /* Nox Liquid: gắn khúc xạ cho giọt trong khung xem trước */
  return () => { off(); clearTimeout(timer); };
}
