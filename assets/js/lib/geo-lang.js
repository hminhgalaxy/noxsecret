/* Tự chọn ngôn ngữ theo quốc gia của khách (Cài đặt › Ngôn ngữ › Tự động — mặc định khi chưa chọn gì).
   Quốc gia lấy từ /api/geo (máy chủ đọc header IP của Vercel, không gọi bên thứ ba, không lưu IP). Kết quả nhớ trong cookie chức năng ssw_lang_geo (7 ngày)
   nên các lần sau không cần hỏi lại. Quốc gia chưa hỗ trợ → English; không hỏi được (mất mạng, chạy thử) → ngôn ngữ của trình duyệt, nhớ ngắn hơn (1 ngày).
   Người dùng đã tự chọn English/Tiếng Việt (cookie ssw_lang) thì KHÔNG bao giờ bị đổi. */
import { kvGet, kvSet, setCookie } from "./cookie.js";
export const GEO_KEY = "ssw_lang_geo", USER_KEY = "ssw_lang";
export const SUPPORTED = ["en", "vi"];
const norm = v => (SUPPORTED.includes(v) ? v : "");
/* ngôn ngữ trình duyệt → ngôn ngữ có bản dịch, không có thì English */
export function fromBrowser(list = (typeof navigator !== "undefined" && (navigator.languages || [navigator.language])) || []) {
  for (const l of list) { const b = String(l || "").slice(0, 2).toLowerCase(); if (SUPPORTED.includes(b)) return b; }
  return "en";
}
export const isAuto = () => !norm(kvGet(USER_KEY));
export const cachedGeo = () => norm(kvGet(GEO_KEY));
/* Hỏi máy chủ (tối đa 2,5 giây). Trả về "en" | "vi"; luôn có giá trị. */
export async function detect(fetcher = fetch) {
  let lang = "", viaIp = false;
  try {
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null, tm = ac && setTimeout(() => ac.abort(), 2500);
    const r = await fetcher("/api/geo", { cache: "no-store", signal: ac && ac.signal }); if (tm) clearTimeout(tm);
    if (r && r.ok) { const j = await r.json(); lang = norm(j && j.lang); viaIp = !!lang; }
  } catch (_) { /* mất mạng / bị chặn: dùng ngôn ngữ trình duyệt */ }
  if (!lang) lang = fromBrowser();
  setCookie(GEO_KEY, lang, viaIp ? 7 : 1); try { localStorage.setItem(GEO_KEY, lang); } catch (_) {}
  return lang;
}
export const forgetGeo = () => kvSet(GEO_KEY, null);
