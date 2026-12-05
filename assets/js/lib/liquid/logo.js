/* Logo kính lỏng vẽ bằng code: viên kính bo tròn, ánh sáng cong ở viền, chữ N+X bằng kính trắng, viền sáng lấy từ HÌNH HỢP (filter) nên không có đường nội bộ. Thay nội dung symbol #logo; tắt Nox Liquid thì khôi phục y nguyên.
   Mọi lớp sáng nằm TRONG clipPath của ô nên không có nét nào thò ra ngoài; viền sáng của chữ vẽ bằng filter (không dùng stroke) nên mũi nhọn không bị kéo thành gai. */
let backup = null;
const art = rm => ART.replace("{A1}", rm ? "" : '<animateTransform attributeName="transform" type="translate" values="0 0;1.2 -3;0 0" dur="7s" repeatCount="indefinite"/>').replace("{A2}", rm ? "" : '<animateTransform attributeName="transform" type="translate" values="0 0;-1.4 -2.6;0 0" dur="9s" repeatCount="indefinite"/>');
const ART = `<defs>
  <linearGradient id="lqlA" x1="12" y1="6" x2="88" y2="96" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#9fc0ff"/><stop offset=".5" stop-color="#b98cff"/><stop offset="1" stop-color="#ff9ccf"/></linearGradient>
  <radialGradient id="lqlB" cx=".28" cy=".16" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".4" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="lqlD" cx=".78" cy=".92" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="lqlC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".98"/><stop offset="1" stop-color="#e6edff" stop-opacity=".8"/></linearGradient>
  <linearGradient id="lqlE" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset=".6" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></linearGradient>
  <clipPath id="lqlK"><rect x="4" y="4" width="92" height="92" rx="34"/></clipPath>
  <filter id="lqlR" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feOffset in="SourceAlpha" dx="1.1" dy="1.3" result="o1"/><feComposite in="SourceAlpha" in2="o1" operator="out" result="e1"/><feOffset in="SourceAlpha" dx="-.9" dy="-1" result="o2"/><feComposite in="SourceAlpha" in2="o2" operator="out" result="e2"/><feColorMatrix in="e1" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .95 0" result="c1"/><feColorMatrix in="e2" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .5 0" result="c2"/><feMerge><feMergeNode in="c1"/><feMergeNode in="c2"/></feMerge></filter>
  <filter id="lqlM" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.5"/></filter>
  <filter id="lqlS" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur in="SourceAlpha" stdDeviation="2.4"/><feOffset dy="3"/><feComponentTransfer><feFuncA type="linear" slope=".35"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
  <g clip-path="url(#lqlK)"><rect x="4" y="4" width="92" height="92" fill="url(#lqlA)"/><rect x="4" y="4" width="92" height="92" fill="url(#lqlB)"/><rect x="4" y="4" width="92" height="92" fill="url(#lqlD)"/>
  <path d="M10 30C14 14 30 8 50 8c-14 6-24 14-30 30z" fill="#fff" opacity=".4"/>
  <g filter="url(#lqlM)" fill="#fff"><g opacity=".3"><path d="M13 97C8 86 24 82 21 71C18 61 33 58 31 48C30 41 38 39 40 33C36 44 45 49 40 58C36 67 47 73 40 85C37 91 40 95 40 97Z"/>{A1}</g>
  <g opacity=".24"><path d="M58 97C55 88 70 84 67 74C65 66 76 64 75 56C76 50 84 48 86 42C84 52 91 57 84 66C80 74 89 81 80 89C78 93 80 97 80 97Z"/>{A2}</g></g></g>
  <rect x="4.9" y="4.9" width="90.2" height="90.2" rx="33.2" fill="none" stroke="url(#lqlE)" stroke-width="1.2"/>
  <path d="M21.9 26L40.9 54.5L45.1 20L51.4 29.5L46.1 74L27 45.5L22.9 80L16.5 70.5ZM53.5 20.8L77.7 68.8L76.5 79.3L52.2 31.3ZM47.7 68.8L83.5 20.8L82.2 31.3L46.5 79.3Z" fill="url(#lqlC)" filter="url(#lqlS)"/>
  <path d="M21.9 26L40.9 54.5L45.1 20L51.4 29.5L46.1 74L27 45.5L22.9 80L16.5 70.5ZM53.5 20.8L77.7 68.8L76.5 79.3L52.2 31.3ZM47.7 68.8L83.5 20.8L82.2 31.3L46.5 79.3Z" fill="#000" filter="url(#lqlR)"/>`;
export function initLogo() {
  const s = document.querySelector("symbol#logo"); if (!s || backup != null) return; backup = s.innerHTML; s.innerHTML = art(matchMedia("(prefers-reduced-motion: reduce)").matches);
  document.body.addEventListener("pointerdown", wob, true);
}
function wob(e) { const m = e.target.closest && e.target.closest(".brand"); if (!m) return; const k = m.querySelector(".mark"); if (!k) return; k.classList.remove("lq-wob"); void k.getBoundingClientRect(); k.classList.add("lq-wob"); setTimeout(() => k.classList.remove("lq-wob"), 800); }
export function stopLogo() { const s = document.querySelector("symbol#logo"); if (s && backup != null) s.innerHTML = backup; backup = null; document.body.removeEventListener("pointerdown", wob, true); }
