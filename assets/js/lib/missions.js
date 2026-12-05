/* Nhiệm vụ nhận Nox Coin. Dữ liệu: nox_missions (DEV tạo, ai cũng đọc) · nox_mclaim/<uid>/<mid> (lần nhận gần nhất của từng người).
   Nhận thưởng = MỘT lần ghi nguyên tử gồm: dấu nhận (last = giờ máy chủ), số dư ví, bản ghi giao dịch. Rules kiểm tra lại tất cả
   (nhiệm vụ đang bật, đủ điều kiện, hết thời gian chờ, số coin đúng bằng phần thưởng) nên không thể nhận quá hoặc nhận lặp. */
import { db, TS } from "./firebase.js";
import { session, onAuth } from "./auth.js";
import { shop } from "./shop.js";
import { favs } from "./favs.js";

export const MS = { missions: null, claims: null, loaded: false };
const subs = new Set(), emit = t => subs.forEach(f => { try { f(t); } catch (e) { console.error(e); } });
export const subscribeMissions = fn => { subs.add(fn); return () => subs.delete(fn); };

export const PERIODS = { daily: "Hằng ngày", weekly: "Hằng tuần", once: "Một lần" };
export const CHECKS = { none: "Không cần điều kiện", email: "Đã xác minh email", twofa: "Đã bật xác minh 2 bước", profile: "Đã viết giới thiệu bản thân", order: "Đã mua hàng ít nhất một lần",
  avatar: "Đã có ảnh đại diện", name: "Đã đặt tên hiển thị", saved: "Đã lưu ít nhất một mục", age7: "Là thành viên từ 7 ngày", age30: "Là thành viên từ 30 ngày" };
const AGE = { age7: 7, age30: 30 }; /* ngày; khớp rules (604800000 ms và 2592000000 ms) */
export const COOLDOWN = { daily: 20 * 3600e3, weekly: 6.5 * 86400e3 }; /* khớp rules: daily ≥ 20 giờ, weekly ≥ 6,5 ngày */
export const MAX_REWARD = 10000;
export const DEFAULTS = [ /* viết bằng tiếng Anh vì website mặc định tiếng Anh; DEV sửa lại tự do. Nhiệm vụ có điều kiện đều được rules kiểm lại ở máy chủ. */
  { title: "Daily check-in", desc: "Open Missions every day and claim your check-in gift.", reward: 10, period: "daily", check: "none", icon: "calendar" },
  { title: "Welcome gift", desc: "A present for new members. Claimable once.", reward: 100, period: "once", check: "none", icon: "gift" },
  { title: "Verify your email", desc: "Verify your email address to keep your account safe.", reward: 50, period: "once", check: "email", icon: "mail" },
  { title: "Turn on 2-step verification", desc: "Enable 2-step verification in Settings › Security.", reward: 100, period: "once", check: "twofa", icon: "shield" },
  { title: "Complete your profile", desc: "Write a short bio about yourself in your Profile.", reward: 30, period: "once", check: "profile", icon: "user" },
  { title: "Add a profile picture", desc: "Pick an avatar in your Profile so people recognise you.", reward: 30, period: "once", check: "avatar", icon: "image", link: "/profile" },
  { title: "Choose a display name", desc: "Set the name shown on your profile.", reward: 20, period: "once", check: "name", icon: "pen", link: "/profile" },
  { title: "Save your first item", desc: "Save something you like, then it follows you to every device.", reward: 20, period: "once", check: "saved", icon: "heart", link: "/" },
  { title: "Your first purchase", desc: "Buy any product in the shop.", reward: 40, period: "once", check: "order", icon: "bag", link: "/shop" },
  { title: "One week with Nox", desc: "Be a member for 7 days. Thank you for staying!", reward: 50, period: "once", check: "age7", icon: "rocket" },
  { title: "One month with Nox", desc: "Be a member for 30 days. A big thank-you gift.", reward: 150, period: "once", check: "age30", icon: "trophy" },
  { title: "Weekly regular", desc: "Visit and claim an extra gift every week.", reward: 70, period: "weekly", check: "none", icon: "star" },
  { title: "Weekly explorer", desc: "Look around the shop and the new features, then claim your weekly treat.", reward: 40, period: "weekly", check: "none", icon: "globe", link: "/shop" },
  { title: "Meet Nox AI", desc: "Say hi to the little water drop in the corner. Claimable once.", reward: 15, period: "once", check: "none", icon: "drop" },
  { title: "Try a new look", desc: "Switch the theme or turn on Nox Liquid in Settings, then come back for a gift.", reward: 15, period: "once", check: "none", icon: "moon", link: "/settings" }
];
const real = () => !!(session.user && !session.isGuest);
let started = false, offUser = null, uidNow = "";
const norm = (id, o) => ({ id, title: String(o.title || ""), desc: String(o.desc || ""), reward: Math.floor(Number(o.reward) || 0), period: PERIODS[o.period] ? o.period : "once", check: CHECKS[o.check] ? o.check : "none",
  link: String(o.link || ""), icon: String(o.icon || ""), on: o.on !== false, ord: Number(o.ord) || 0, ts: Number(o.ts) || 0 });
export function startMissions() {
  if (started || !db) return; started = true;
  db.ref("nox_missions").on("value", s => { const v = s.val() || {}; MS.missions = Object.keys(v).map(k => norm(k, v[k] || {})).filter(m => m.title && m.reward > 0).sort((a, b) => a.ord - b.ord || a.ts - b.ts); MS.loaded = true; emit("missions"); },
    () => { MS.missions = []; MS.loaded = true; emit("missions"); });
  const sync = () => {
    const uid = real() ? session.user.uid : ""; if (uid === uidNow && MS.claims !== null) return; uidNow = uid; if (offUser) { offUser(); offUser = null; } MS.claims = uid ? null : {}; emit("claims"); if (!uid) return;
    const ref = db.ref("nox_mclaim/" + uid), h = ref.on("value", s => { MS.claims = s.val() || {}; emit("claims"); }, () => { MS.claims = {}; emit("claims"); }); offUser = () => ref.off("value", h);
  };
  onAuth(sync); sync();
}
export const list = () => (MS.missions || []).filter(m => m.on);
export const claimOf = id => (MS.claims && MS.claims[id]) || null;
/* điều kiện của nhiệm vụ (kiểm ở trình duyệt để báo trước; rules kiểm lại ở máy chủ) */
export function condition(m) {
  const u = session.user; if (!real()) return { ok: false, why: "Đăng nhập để nhận thưởng." }; if (!u.emailVerified) return { ok: false, why: "Hãy xác minh email trước khi nhận thưởng.", fix: "/profile" };
  if (m.check === "twofa" && !(session.sec && session.sec.twofa === true)) return { ok: false, why: "Cần bật xác minh 2 bước.", fix: "/settings" };
  if (m.check === "profile" && !String(session.profile && session.profile.bio || "").trim()) return { ok: false, why: "Cần viết giới thiệu bản thân.", fix: "/profile" };
  if (m.check === "order" && !(shop.orders && shop.orders.length)) return { ok: false, why: "Cần mua hàng ít nhất một lần.", fix: m.link || "/shop" };
  const pf = session.profile || {};
  if (m.check === "avatar" && !String(pf.photo || "").trim()) return { ok: false, why: "Cần chọn ảnh đại diện.", fix: "/profile" };
  if (m.check === "name" && String(pf.name || "").trim().length < 2) return { ok: false, why: "Cần đặt tên hiển thị.", fix: "/profile" };
  if (m.check === "saved" && !favs().length) return { ok: false, why: "Cần lưu ít nhất một mục.", fix: m.link || "/" };
  if (AGE[m.check]) { const days = Math.floor((Date.now() - (Number(pf.createdAt) || Date.now())) / 86400e3); if (!(Number(pf.createdAt) > 0) || days < AGE[m.check]) return { ok: false, why: "Cần là thành viên từ " + AGE[m.check] + " ngày" + (pf.createdAt ? " (còn " + (AGE[m.check] - Math.max(0, days)) + " ngày)." : "."), fix: "" }; }
  return { ok: true };
}
/* trạng thái: ready (nhận được) · wait (đang chờ, còn left ms) · done (nhiệm vụ một lần đã nhận) · locked (chưa đủ điều kiện) */
export function state(m, now = Date.now()) {
  const c = claimOf(m.id), last = c ? Number(c.last) || 0 : 0;
  if (c && m.period === "once") return { s: "done", got: c.n || 1 };
  if (c && m.period !== "once") { const left = last + COOLDOWN[m.period] - now; if (left > 0) return { s: "wait", left }; }
  const cd = condition(m); return cd.ok ? { s: "ready" } : { s: "locked", why: cd.why, fix: cd.fix };
}
export const readyCount = () => list().filter(m => state(m).s === "ready").length;
export const MISSION_MSG = { denied: "Chưa nhận được thưởng. Có thể bạn đã nhận rồi hoặc chưa đủ điều kiện — hãy thử lại sau ít phút." };
/* Nhận thưởng: đọc số dư mới nhất rồi ghi một lần nguyên tử; nếu số dư vừa đổi (vừa mua hàng) thì đọc lại và thử một lần nữa */
export async function claim(mid) {
  if (!db) throw new Error("Chưa kết nối được dữ liệu. Vui lòng tải lại trang.");
  const m = (MS.missions || []).find(x => x.id === mid); if (!m || !m.on) throw new Error("Nhiệm vụ này không còn nữa.");
  const st = state(m); if (st.s !== "ready") throw new Error(st.s === "done" ? "Bạn đã nhận nhiệm vụ này rồi." : st.s === "wait" ? "Chưa tới lúc nhận lại." : st.why || "Chưa đủ điều kiện.");
  const uid = session.user.uid, prev = claimOf(mid);
  for (let i = 0; i < 2; i++) {
    const bal = Math.floor(Number((await db.ref("nox_wallet/" + uid + "/balance").once("value")).val()) || 0), tx = db.ref("nox_txs/" + uid).push().key, up = {};
    up["nox_mclaim/" + uid + "/" + mid] = { last: TS(), n: (prev && Number(prev.n) || 0) + 1 };
    up["nox_wallet/" + uid + "/balance"] = bal + m.reward; up["nox_wallet/" + uid + "/lastClaim"] = mid;
    up["nox_txs/" + uid + "/" + tx] = { type: "mission", amount: m.reward, ts: TS(), note: m.title.slice(0, 80), mid };
    try { await db.ref().update(up); return { reward: m.reward }; } catch (e) { if (i === 1 || !/PERMISSION/i.test(String(e && (e.code || e.message)))) throw Object.assign(new Error(MISSION_MSG.denied), { code: e && e.code }); }
  }
}
/* ───── DEV ───── */
const guard = () => { if (!db) throw new Error("Chưa kết nối được dữ liệu. Vui lòng tải lại trang."); if (!session.isDev) throw new Error("Bạn không có quyền thực hiện thao tác này."); };
export function saveMission(id, f) {
  guard(); const title = String(f.title || "").trim(), desc = String(f.desc || "").trim(), reward = Math.floor(Number(f.reward)), link = String(f.link || "").trim();
  if (!title) return Promise.reject(new Error("Vui lòng nhập tên nhiệm vụ.")); if (title.length > 80) return Promise.reject(new Error("Tên nhiệm vụ tối đa 80 ký tự."));
  if (desc.length > 300) return Promise.reject(new Error("Mô tả tối đa 300 ký tự."));
  if (!(reward >= 1 && reward <= MAX_REWARD)) return Promise.reject(new Error("Phần thưởng từ 1 đến " + MAX_REWARD + " Nox Coin."));
  if (!PERIODS[f.period]) return Promise.reject(new Error("Chọn chu kỳ nhận.")); if (!CHECKS[f.check]) return Promise.reject(new Error("Chọn điều kiện."));
  if (link && !/^\/[A-Za-z0-9\-._~\/?=&%#]*$/.test(link)) return Promise.reject(new Error("Liên kết phải là đường dẫn trong website, ví dụ /shop."));
  const key = id || db.ref("nox_missions").push().key, prev = (MS.missions || []).find(x => x.id === id);
  const o = { title, desc, reward, period: f.period, check: f.check, on: f.on !== false, ord: Number(f.ord) || (prev ? prev.ord : (MS.missions || []).length), ts: prev ? prev.ts || Date.now() : Date.now() };
  if (link) o.link = link; if (f.icon) o.icon = String(f.icon).slice(0, 20);
  return db.ref("nox_missions/" + key).set(o).then(() => key);
}
export const deleteMission = id => { guard(); return db.ref("nox_missions/" + id).remove(); };
/* Nạp nhiệm vụ mẫu: chỉ thêm những nhiệm vụ CHƯA có (so theo tên), không nhân đôi khi bấm lại. Trả về số nhiệm vụ đã thêm. */
export function seedDefaults() {
  guard(); const up = {}, now = Date.now(), have = new Set((MS.missions || []).map(m => m.title.trim().toLowerCase())); let n = 0, ord = Math.max(-1, ...(MS.missions || []).map(m => m.ord));
  DEFAULTS.forEach(d => { if (have.has(d.title.toLowerCase())) return; const k = db.ref("nox_missions").push().key; up["nox_missions/" + k] = { ...d, on: true, ord: ++ord, ts: now + n }; n++; });
  return n ? db.ref().update(up).then(() => n) : Promise.resolve(0);
}
