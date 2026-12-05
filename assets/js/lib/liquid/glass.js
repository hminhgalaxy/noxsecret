/* Lớp kính tách riêng cho các khung nổi (thanh trên, thanh tab, menu bên, popup, cửa sổ nổi, khung Nox AI, thanh cookie).
   Vì sao: một phần tử có backdrop-filter trở thành "gốc nền" — mọi nút BÊN TRONG nó chỉ nhìn thấy lớp nền của chính khung chứ không thấy trang phía sau,
   nên khúc xạ (bóp méo) của các nút nhỏ trong khung bị mất hẳn. Giờ khung KHÔNG tự lọc nền nữa; việc lọc + khúc xạ chuyển sang một phần tử con .lq-gl nằm sau nội dung
   (CSS ở lq-glass.css) và các nút bên trong thành thấu kính thật, bóp méo được trang phía sau như các nút nhỏ ở ngoài khung.
   Nếu khung bị vẽ lại làm mất lớp này, MutationObserver (chỉ theo dõi con trực tiếp) gắn lại; trong lúc thiếu lớp, CSS tự dùng lại backdrop-filter của khung (:has). */
export const GLASS_HOSTS = "#hdr,#tabbar,#side,#lqCats,#lqMusic,#lqEditBar,section.pop,.cw-panel,.sk-hd,.sk-form,.sk-logwrap,.sk-modes,#ckBar";
const watchers = new Map(); /* khung → MutationObserver */
const own = h => { for (const c of h.children) if (c.classList.contains("lq-gl")) return c; return null; };
export function ensureGlass(host) {
  let g = own(host);
  if (!g) {
    g = document.createElement("i"); g.className = "lq-gl"; g.setAttribute("aria-hidden", "true");
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.insertBefore(g, host.firstChild);
  }
  if (!watchers.has(host)) {
    const mo = new MutationObserver(() => { if (host.isConnected && !own(host)) ensureGlass(host); });
    mo.observe(host, { childList: true }); watchers.set(host, mo);
  }
  return g;
}
export function dropGlass(host) {
  const mo = watchers.get(host); if (mo) { mo.disconnect(); watchers.delete(host); }
  const g = own(host); if (g) g.remove();
}
export function clearGlass() {
  [...watchers.keys()].forEach(dropGlass);
  document.querySelectorAll(".lq-gl").forEach(g => g.remove());
}
/* dọn các khung đã bị gỡ khỏi trang (popup đóng) */
export function pruneGlass() { [...watchers.keys()].forEach(h => { if (!h.isConnected) dropGlass(h); }); }
