/* Nox OS — phiên bản & cập nhật.
   Website KHÔNG tự cập nhật khi bạn truy cập: mỗi máy giữ một "phiên bản đã cài" (cookie). Khi DEV đăng bản mới (nox_osrel), nó chỉ hiện thông báo
   "có bản cập nhật" — người dùng tự bấm "Cập nhật ngay" trong Nox OS thì phiên bản đã cài mới đổi.
   Tính năng nào chỉ dành cho bản mới thì mã hỏi `atLeast("1.00.2")`; chưa cập nhật thì chưa có tính năng đó. */
import { kvGet, kvSet } from "./cookie.js";
import { store } from "./store.js";

export const BASE_VERSION = "1.0", OS_KEY = "ssw_os_ver", SEEN_KEY = "ssw_os_seen";
export const VER_RE = /^\d{1,3}(\.\d{1,3}){1,3}$/;
export const okVer = v => VER_RE.test(String(v || "").trim());
const parts = v => String(v || "").trim().split(".").map(n => parseInt(n, 10) || 0);
/* so sánh theo từng số ("1.0" = "1.00.0" < "1.00.1" < "1.00.2" < "1.1") */
export function cmpVer(a, b) { const x = parts(a), y = parts(b), n = Math.max(x.length, y.length); for (let i = 0; i < n; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; } return 0; }
/* hiển thị: bỏ phần thừa "1.00" → "1.0" cho bản gốc, giữ nguyên bản DEV đặt */
export const showVer = v => (cmpVer(v, BASE_VERSION) === 0 ? BASE_VERSION : String(v).trim());

export function installed() { const v = kvGet(OS_KEY); return okVer(v) && cmpVer(v, BASE_VERSION) >= 0 ? v : BASE_VERSION; }
export const atLeast = v => cmpVer(installed(), v) >= 0;
export function install(v) { if (!okVer(v)) return false; kvSet(OS_KEY, cmpVer(v, BASE_VERSION) === 0 ? null : v); document.dispatchEvent(new CustomEvent("os-version")); return true; }

/* Danh sách bản do DEV đăng, mới nhất trước. at = thời điểm phát hành (chưa tới = "sắp ra mắt"). */
export const releases = () => (store.osrel || []).slice().sort((a, b) => cmpVer(b.ver, a.ver));
export const isOut = (r, now = Date.now()) => !!r && (!r.at || r.at <= now);
/* trạng thái so với bản đã cài: bản mới nhất đã phát hành (có thể cập nhật) + bản sắp ra mắt gần nhất */
export function status(now = Date.now()) {
  const cur = installed(), newer = releases().filter(r => cmpVer(r.ver, cur) > 0);
  const out = newer.filter(r => isOut(r, now)), soon = newer.filter(r => !isOut(r, now)).sort((a, b) => a.at - b.at);
  return { cur, available: out[0] || null, soon: soon[0] || null, newer };
}
/* Đã báo popup cho phiên bản nào (mỗi bản chỉ báo một lần ở máy này; "sắp ra" và "đã ra" tính riêng) */
const seenMap = () => { try { return JSON.parse(kvGet(SEEN_KEY) || "{}") || {}; } catch (_) { return {}; } };
export const seenState = id => seenMap()[id] || "";
export function markSeenState(id, st) { const m = seenMap(); m[id] = st; const ks = Object.keys(m); if (ks.length > 12) delete m[ks[0]]; kvSet(SEEN_KEY, JSON.stringify(m)); }
