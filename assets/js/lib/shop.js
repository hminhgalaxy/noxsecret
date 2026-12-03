/* Tầng dữ liệu cửa hàng: hàng hóa, mục lục, ví Nox Coin, đơn hàng, lịch sử giao dịch, giỏ hàng.
   Trình duyệt CHỈ ĐỌC ví / đơn / giao dịch. Coin được cộng bằng Nhiệm vụ (lib/missions.js, Rules kiểm tra) và trừ khi mua hàng
   (máy chủ, /api/account — xem api/_lib/shop.js). Không còn nạp tiền. */
import { db } from "./firebase.js";
import { session, onAuth } from "./auth.js";
import { api, apiMessage } from "./account.js";
import { dlog } from "./log.js";
import { kvGet, kvSet } from "./cookie.js";
import { toast } from "./util.js";
import { fmtCoin, brand } from "./brand.js";

export const SHOP = "nox_shop";
export const shop = { items: null, cats: null, wallet: null, orders: null, txs: null, info: null, connected: false };
const subs = new Set();
export const subscribeShop = fn => { subs.add(fn); return () => subs.delete(fn); };
const emit = t => subs.forEach(f => { try { f(t); } catch (e) { console.error(e); } });

/* ───── Định dạng: chỉ Nox Coin ("1,250 SC"; trên tên miền Noxeras là "NC") ───── */
export const coin = fmtCoin;
export const coinShort = n => { n = Math.max(0, Math.floor(Number(n) || 0)); return n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 1 : 0).replace(/\.0$/, "") + "M" : n >= 1e4 ? Math.floor(n / 1e3) + "k" : n.toLocaleString("en-US"); };
export const signedCoin = n => (n > 0 ? "+" : n < 0 ? "−" : "") + fmtCoin(Math.abs(n));
export const coinName = () => brand().coin;

/* ───── Chuẩn hóa dữ liệu ───── */
export const MODES = { text: "Giao tự động: cùng một nội dung (link, mã…)", lines: "Giao tự động: mỗi dòng là một sản phẩm (key, tài khoản…)", manual: "Giao tay: dev gửi qua hộp thư" };
export function normProduct(id, o) {
  o = o && typeof o === "object" ? o : {};
  const imgs = Object.keys(o.imgs || {}).sort().map(k => o.imgs[k]).filter(v => typeof v === "string");
  const gallery = [o.img].concat(imgs).filter(v => typeof v === "string" && v);
  return {
    id, name: String(o.name || "(không tên)"), desc: String(o.desc || ""), price: Math.max(0, Math.floor(Number(o.price) || 0)), cat: String(o.cat || ""),
    stock: typeof o.stock === "number" ? Math.max(0, Math.floor(o.stock)) : null, mode: o.mode === "lines" || o.mode === "manual" ? o.mode : "text",
    gallery, img: gallery[0] || "", active: o.active !== false, sold: Math.floor(Number(o.sold) || 0), sort: Number(o.sort) || 0, createdAt: Number(o.createdAt) || 0
  };
}
export const soldOut = p => p.stock !== null && p.stock <= 0;
export const stockLabel = p => (p.stock === null ? "Còn hàng" : p.stock <= 0 ? "Hết hàng" : "Còn " + p.stock);
export const productById = id => (shop.items || []).find(p => p.id === id) || null;
export const visibleProducts = () => (shop.items || []).filter(p => p.active);
export const catList = () => (shop.cats || []).slice();
export const catName = id => { const c = (shop.cats || []).find(x => x.id === id); return c ? c.name : ""; };

/* ───── Lắng nghe ───── */
const live = (path, cb) => { if (!db) { cb(null, true); return () => {}; } const ref = db.ref(path), h = ref.on("value", s => cb(s.val(), false), e => { dlog("er", "Shop: " + (e.code || e.message)); cb(null, true); }); return () => ref.off("value", h); };
let offPub = [], offUser = [], uidNow = "", started = false;
const rows = v => Object.keys(v || {}).map(k => ({ id: k, ...v[k] }));
export function startShop() {
  if (started) return; started = true;
  offPub = [
    live(SHOP + "/items", v => { shop.items = rows(v).map(r => normProduct(r.id, r)).sort((a, b) => (b.sort - a.sort) || (b.createdAt - a.createdAt)); emit("items"); }),
    live(SHOP + "/cats", v => { shop.cats = rows(v).map(r => ({ id: r.id, name: String(r.name || ""), sort: Number(r.sort) || 0, icon: r.icon || "" })).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "vi")); emit("cats"); })
  ];
  onAuth(syncUser);
}
const real = () => !!(session.user && !session.isGuest);
function syncUser() {
  const uid = real() ? session.user.uid : "";
  if (uid === uidNow) return; uidNow = uid;
  offUser.forEach(f => f()); offUser = [];
  shop.wallet = null; shop.orders = null; shop.txs = null; shop.info = null; emit("wallet");
  if (!uid) return;
  if (session.isDev) { if (canUseWallet()) loadWalletInfo().catch(e => { shop.walletErr = e && e.message || "?"; emit("info"); toast("Ví dev chưa được cấp số dư. Mở Dev › Kết nối máy chủ để kiểm tra.", "warn"); }); } /* ví dev được cấp số dư khởi đầu ở lần gọi đầu tiên */
  offUser = [
    live("nox_wallet/" + uid, v => { shop.wallet = { balance: v ? Math.floor(v.balance || 0) : 0 }; emit("wallet"); }),
    live("nox_orders/" + uid, v => { shop.orders = rows(v).sort((a, b) => (b.ts || 0) - (a.ts || 0)); emit("orders"); }),
    live("nox_txs/" + uid, v => { shop.txs = rows(v).sort((a, b) => (b.ts || 0) - (a.ts || 0)); emit("txs"); })
  ];
}
export const balance = () => (shop.wallet ? shop.wallet.balance : 0);
export const canUseWallet = () => real() && !!session.user.emailVerified;

/* ───── Giỏ hàng (lưu trong trình duyệt này) ───── */
const CK = "ssw_cart";
let cart = (() => { try { const v = JSON.parse(kvGet(CK)); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } })();
const saveCart = () => { kvSet(CK, JSON.stringify(cart)); emit("cart"); };
export const cartCount = () => Object.values(cart).reduce((s, q) => s + (Number(q) || 0), 0);
export const cartLines = () => Object.keys(cart).map(id => ({ id, qty: cart[id], p: productById(id) })).filter(l => l.p && l.p.active);
export const cartTotal = () => cartLines().reduce((s, l) => s + l.p.price * l.qty, 0);
export function addToCart(id, qty = 1) {
  const p = productById(id); const max = p && p.stock !== null ? p.stock : 99;
  cart[id] = Math.max(1, Math.min(99, Math.min(max || 1, (cart[id] || 0) + qty))); saveCart();
}
export function setQty(id, qty) { qty = Math.floor(Number(qty) || 0); if (qty <= 0) delete cart[id]; else { const p = productById(id); cart[id] = Math.min(99, p && p.stock !== null ? Math.max(1, p.stock) : 99, qty); } saveCart(); }
export function clearCart(ids) { (ids || Object.keys(cart)).forEach(id => { delete cart[id]; }); saveCart(); }
addEventListener("storage", e => { if (e.key === CK) { try { cart = JSON.parse(e.newValue) || {}; } catch (_) { cart = {}; } emit("cart"); } });

/* ───── Gọi máy chủ ───── */
const DEV_MSG = { not_configured: "Cửa hàng chưa được bật trên máy chủ. Quản trị viên cần cấu hình Firebase Admin." }; /* chữ kỹ thuật chỉ dành cho dev */
const err = (r, extra) => Object.assign(new Error((extra && extra[r.code]) || (session.isDev && DEV_MSG[r.code]) || SHOP_MSG[r.code] || apiMessage(r)), { code: "api/" + r.code, res: r });
const SHOP_MSG = {
  insufficient: "Bạn chưa đủ Nox Coin. Hãy làm thêm nhiệm vụ để nhận coin.", out_of_stock: "Rất tiếc, có món đã hết hàng hoặc không đủ số lượng.",
  gone: "Có món trong giỏ không còn bán nữa.", bad_cart: "Giỏ hàng không hợp lệ. Hãy kiểm tra lại số lượng.", banned: "Tài khoản này đang bị khóa.", conflict: "Hệ thống đang bận, hãy thử lại.",
  bad_file: "Tệp này không được hỗ trợ hoặc quá lớn. Hãy gửi ảnh PNG, JPG hoặc WebP.", too_big: "Tệp quá lớn.", too_many_files: "Cuộc trò chuyện này đã đạt giới hạn số tệp.", closed: "Cuộc trò chuyện này đã đóng.", muted: "Bạn đang bị tắt tiếng nên chưa gửi được tệp.",
  unverified: "Hãy xác minh email trước khi dùng ví và mua hàng.", not_configured: "Cửa hàng đang được thiết lập. Bạn quay lại sau ít phút nhé."
};
async function call(action, body) { const r = await api(action, body); if (!r.ok) throw err(r); return r; }
export async function loadWalletInfo(force) { if (shop.info && !force) return shop.info; const r = await call("wallet-info"); shop.info = r; emit("info"); return r; }
export async function checkout(lines) { const r = await call("shop-buy", { items: lines.map(l => ({ id: l.id, qty: l.qty })) }); clearCart(lines.map(l => l.id)); return r; }
export const devDeliver = (uid, oid) => call("order-deliver", { uid, oid });
export const devRefund = (uid, oid) => call("order-refund", { uid, oid });
export const devSeoSync = () => call("seo-sync");
