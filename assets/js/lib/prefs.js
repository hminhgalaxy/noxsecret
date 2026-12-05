/* Cài đặt người dùng (lưu trình duyệt): giao diện sáng/tối, kính mờ, âm thanh */
const K_THEME = "ssw_theme", K_MUTE = "ssw_muted", K_GLASS = "ssw_glass";
import { kvGet, kvSet } from "./cookie.js";
const get = k => kvGet(k), set = (k, v) => kvSet(k, v);
/* Mặc định "dark" (giữ nguyên diện mạo site gốc); "system" là lựa chọn của người dùng */
/* Chủ đề màu: Midnight (mặc định) · Aurora · Ocean · Emerald · Sunset · Rose · Cổ điển (đen-trắng-xám). Lưu trong cookie. */
export const SKINS = [
  { id: "midnight", label: "Midnight", hint: "Xanh đêm", a: "#0b1020", b: "#9fb0ff" }, { id: "aurora", label: "Aurora", hint: "Tím cực quang", a: "#120b22", b: "#c9a6ff" },
  { id: "ocean", label: "Ocean", hint: "Xanh biển", a: "#061a1f", b: "#8fe3ff" }, { id: "emerald", label: "Emerald", hint: "Xanh ngọc", a: "#07170f", b: "#8df0b9" },
  { id: "sunset", label: "Sunset", hint: "Cam hoàng hôn", a: "#1f0f08", b: "#ffb08a" }, { id: "rose", label: "Rose", hint: "Hồng đào", a: "#1f0a13", b: "#ffa3c4" },
  { id: "classic", label: "Cổ điển", hint: "Đen · trắng · xám", a: "#0a0a0a", b: "#fafafa" }
];
export const getSkin = () => { const v = get("ssw_skin"); return SKINS.some(x => x.id === v) ? v : "midnight"; };
export function applySkin() { document.documentElement.dataset.skin = getSkin(); }
export function setSkin(id) { set("ssw_skin", id === "midnight" ? null : id); applySkin(); applyThemePref(); emit(); }
export const getThemePref = () => { const v = get(K_THEME); return v === "light" || v === "system" ? v : "dark"; };
export const resolveTheme = (pref = getThemePref()) => pref === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : pref;
export function applyThemePref() {
  const r = resolveTheme(); document.documentElement.dataset.theme = r; applySkin(); if (isGlass()) applyGlass(); if (isLiquid()) applyLq();
  const m = document.querySelector('meta[name="theme-color"]'); if (m) { const sk = SKINS.find(x => x.id === getSkin()); m.content = r === "light" ? "#fafafa" : (sk ? sk.a : "#0a0a0a"); }
  return r;
}
export function setThemePref(p) { set(K_THEME, p); applyThemePref(); emit(); }
if (typeof matchMedia === "function") matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { if (getThemePref() === "system") applyThemePref(); });
export const isMuted = () => get(K_MUTE) === "1";
export const setMuted = m => set(K_MUTE, m ? "1" : null);
/* ── Số đo lưu trình duyệt ── */
const num = (k, d, lo, hi) => { const v = parseFloat(get(k)); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const emit = () => document.dispatchEvent(new CustomEvent("prefs-change"));
export const K_ALL = ["ssw_ui", "ssw_lq_mat", "ssw_lq_blur", "ssw_lq_clear", "ssw_lq_layout", "ssw_lq_cats", "ssw_lq_skbig", "ssw_skin", "ssw_gfx", "ssw_theme", "ssw_muted", "ssw_glass", "ssw_gl_blur", "ssw_gl_clear", "ssw_bg", "ssw_bg_bright", "ssw_vol", "ssw_rm", "ssw_hc", "ssw_dens", "ssw_nosplash", "ssw_side", "ssw_crisp", "ssw_skias", "ssw_scott", "ssw_sk_pos", "ssw_sk_mini"];

/* Kính mờ: tắt (mặc định) = khung đặc theo giao diện; bật = khung trong suốt, chỉ còn viền.
   Hai thanh chỉnh: Độ mờ (làm mờ phần phía sau khung) và Độ trong (khung trong tới mức nào). */
export const GLASS_DEF = { blur: 14, clear: 85 };
export const isGlass = () => get(K_GLASS) === "1";
export const getGlassBlur = () => num("ssw_gl_blur", GLASS_DEF.blur, 0, 40);
export const getGlassClear = () => num("ssw_gl_clear", GLASS_DEF.clear, 0, 100);
export function setGlass(on) { set(K_GLASS, on ? "1" : null); applyGlass(); }
export function setGlassBlur(v) { set("ssw_gl_blur", Math.round(v)); applyGlass(); }
export function setGlassClear(v) { set("ssw_gl_clear", Math.round(v)); applyGlass(); }
export function applyGlass() {
  const d = document.documentElement, st = d.style;
  if (!isGlass() || isLiquid()) { delete d.dataset.glass; ["--surface", "--surface-2", "--surface-3", "--gl-blur", "--text-2", "--text-3"].forEach(p => st.removeProperty(p)); return; }
  d.dataset.glass = "on";
  const c = getGlassClear() / 100, light = d.dataset.theme === "light", f = x => x.toFixed(3);
  /* c = 0 → khung gần như đặc; c = 1 → khung gần như trong hoàn toàn */
  const a = light ? 0.92 - 0.86 * c : 0.5 - 0.485 * c;
  const rgb = light ? "255,255,255" : "255,255,255";
  st.setProperty("--surface", `rgba(${rgb},${f(a)})`);
  st.setProperty("--surface-2", `rgba(${rgb},${f(Math.min(light ? 0.95 : 0.6, a + (light ? 0.2 : 0.05 + 0.1 * (1 - c))))})`);
  st.setProperty("--surface-3", light ? `rgba(0,0,0,${f(0.05 + 0.05 * (1 - c))})` : `rgba(255,255,255,${f(Math.min(0.1, a * 1.1 + 0.02))})`);
  st.setProperty("--gl-blur", getGlassBlur() + "px");
  /* Trên kính trong suốt chữ phụ sáng hơn một chút để vẫn rõ khi nền phía sau thay đổi */
  if (!light) { st.setProperty("--text-2", "#c4c4c4"); st.setProperty("--text-3", "#a8a8a8"); } else { st.removeProperty("--text-2"); st.removeProperty("--text-3"); }
}
/* ── Chất liệu kính Liquid: Trong (mặc định) · Mờ · Đục, cùng hai thanh chỉnh Độ mờ (0–40px) và Độ trong (0–100%) ──
   Trong: không làm mờ, thân kính gần như không màu. Mờ: làm mờ nền phía sau + thân kính trắng đục nhẹ. Đục: màu đặc, không nhìn xuyên.
   Chọn chất liệu thì hai thanh về giá trị mặc định của chất liệu đó; kéo thanh thì chỉnh tiếp trên chất liệu đang chọn. */
export const LQ_MATS = ["clear", "frost", "solid"];
export const LQ_DEF = { clear: { blur: 0, clr: 80 }, frost: { blur: 16, clr: 45 }, solid: { blur: 0, clr: 10 } };
export const getLqMat = () => { const m = get("ssw_lq_mat"); return LQ_MATS.includes(m) ? m : "clear"; };
export const getLqBlur = () => num("ssw_lq_blur", LQ_DEF[getLqMat()].blur, 0, 40);
export const getLqClear = () => num("ssw_lq_clear", LQ_DEF[getLqMat()].clr, 0, 100);
export function setLqMat(m) { set("ssw_lq_mat", m === "clear" || !LQ_MATS.includes(m) ? null : m); set("ssw_lq_blur", null); set("ssw_lq_clear", null); applyLq(); emit(); }
export function setLqBlur(v) { set("ssw_lq_blur", Math.round(v)); applyLq(); }
export function setLqClear(v) { set("ssw_lq_clear", Math.round(v)); applyLq(); }
export function resetLq() { set("ssw_lq_blur", null); set("ssw_lq_clear", null); applyLq(); }
const LQ_PROPS = ["--lq-blur", "--lq-fa", "--lq-fb", "--lq-fs", "--lq-sat", "--lq-bright"];
export function applyLq() {
  const d = document.documentElement, st = d.style;
  if (!isLiquid()) { delete d.dataset.lqMat; delete d.dataset.lqBlur; LQ_PROPS.forEach(p => st.removeProperty(p)); return; }
  const mat = getLqMat(), blur = getLqBlur(), c = getLqClear() / 100, light = d.dataset.theme === "light", f = x => x.toFixed(3), inv = 1 - c;
  d.dataset.lqMat = mat; if (blur > 0) d.dataset.lqBlur = "1"; else delete d.dataset.lqBlur;
  /* fa: độ đậm của thân kính ở góc trên-trái; fb: góc dưới-phải; fs: lớp khói (giữ chữ phía trước dễ đọc khi kính rất trong) */
  let fa, fb, fs;
  if (mat === "solid") { fa = 0.84 + 0.16 * inv; fb = 0.78 + 0.16 * inv; fs = 0; }
  else if (mat === "frost") { fa = (light ? 0.3 : 0.07) + 0.5 * inv; fb = fa * 0.55; fs = (light ? 0.02 : 0.1) * (0.4 + inv); }
  else { fa = (light ? 0.1 : 0.015) + (light ? 0.62 : 0.5) * Math.pow(inv, 1.7); fb = fa * 0.36; fs = (light ? 0.035 : 0.24) * (0.3 + inv * 0.9); }
  st.setProperty("--lq-blur", blur + "px");
  st.setProperty("--lq-fa", f(Math.min(fa, 1))); st.setProperty("--lq-fb", f(Math.min(fb, 1))); st.setProperty("--lq-fs", f(fs));
  st.setProperty("--lq-sat", String(mat === "frost" ? (light ? 1.5 : 1.7) : (light ? 1.2 : 1.25)));
  st.setProperty("--lq-bright", String(mat === "frost" ? (light ? 1.04 : 1.08) : (light ? 1.02 : 1.06)));
}
/* ── Mức đồ họa: low (Tối ưu, mặc định) · mid (Trung bình) · high (Cao) ──
   low: bố cục gọn, không animation, nền ô vuông đứng yên, có âm thanh.
   mid: animation hiện tại + nền ô vuông chuyển động nhẹ, có âm thanh, KHÔNG hiện nền website.
   high: hiện nền website + âm thanh + animation nâng cao. */
export const GFX = ["low", "mid", "high"];
export const getGfx = () => { if (isLiquid()) return "high"; const v = get("ssw_gfx"); return v === "mid" || v === "high" ? v : "low"; };
export function setGfx(v) { set("ssw_gfx", v === "mid" || v === "high" ? v : null); applyBgPrefs(); applyComfort(); emit(); }
/* Nền website: ẩn hẳn, hoặc chỉnh độ sáng (30%–150%). Chỉ hiện ở mức đồ họa Cao. */
export const isBgHidden = () => get("ssw_bg") === "0";
export const getBgBright = () => num("ssw_bg_bright", 100, 30, 150);
export function setBgHidden(h) { set("ssw_bg", h ? "0" : null); applyBgPrefs(); emit(); }
export function setBgBright(v) { set("ssw_bg_bright", Math.round(v) === 100 ? null : Math.round(v)); applyBgPrefs(); }
export function applyBgPrefs() { const d = document.documentElement; d.style.setProperty("--bg-bright", String(getBgBright() / 100)); (isBgHidden() || getGfx() !== "high") ? d.dataset.bg = "off" : delete d.dataset.bg; }
/* Âm lượng nhạc nền */
export const getVolume = () => num("ssw_vol", 55, 0, 100);
export function setVolume(v) { set("ssw_vol", Math.round(v)); emit(); }
/* Thoải mái khi dùng: giảm chuyển động, tương phản cao, bố cục gọn, màn mở đầu */
const flag = k => get(k) === "1";
export const isReduceMotion = () => flag("ssw_rm"), isHighContrast = () => flag("ssw_hc"), isCompact = () => get("ssw_dens") === "compact", isIntroOff = () => flag("ssw_nosplash");
export const isCrisp = () => flag("ssw_crisp");
/* Nox AI (cái đầu trợ giúp): bật mặc định, tắt được trong Cài đặt. Khóa cũ ssw_scott vẫn được dọn khi đặt lại */
export const isSkiasOn = () => get("ssw_skias") !== "0" && get("ssw_scott") !== "0";
export const setSkiasOn = on => { set("ssw_skias", on ? null : "0"); if (on) set("ssw_scott", null); emit(); };
export function setFlag(name, on) {
  if (name === "crisp") set("ssw_crisp", on ? "1" : null);
  else if (name === "motion") set("ssw_rm", on ? "1" : null); else if (name === "contrast") set("ssw_hc", on ? "1" : null);
  else if (name === "compact") set("ssw_dens", on ? "compact" : null); else if (name === "intro") set("ssw_nosplash", on ? null : "1");
  applyComfort();
}
export function applyComfort() {
  const d = document.documentElement;
  d.dataset.gfx = getGfx();
  isCrisp() ? d.dataset.crisp = "on" : delete d.dataset.crisp;
  isReduceMotion() ? d.dataset.motion = "reduced" : delete d.dataset.motion;
  isHighContrast() ? d.dataset.contrast = "high" : delete d.dataset.contrast;
  isCompact() ? d.dataset.density = "compact" : delete d.dataset.density;
}
/* Đưa mọi tuỳ chỉnh hiển thị về mặc định (không đổi ngôn ngữ) */
export function resetPrefs() { K_ALL.forEach(k => set(k, null)); applyThemePref(); applyLq(); applyGlass(); applyBgPrefs(); applyComfort(); emit(); }
export function applyAllPrefs() { applyLq(); applyGlass(); applyBgPrefs(); applyComfort(); }

/* ── Giao diện Nox Liquid (kính lỏng): "liquid" = bật, mặc định = giao diện chuẩn ──
   Chỉ ghi lựa chọn; phần nạp CSS + khởi động nằm ở lib/lq-boot.js và lib/liquid/ (nạp theo nhu cầu). */
export const isLiquid = () => get("ssw_ui") === "liquid";
export function applyUi() { const d = document.documentElement; isLiquid() ? d.dataset.ui = "liquid" : delete d.dataset.ui; applyLq(); applyGlass(); applyBgPrefs(); applyComfort(); }
export function setLiquid(on) { set("ssw_ui", on ? "liquid" : null); emit(); }
