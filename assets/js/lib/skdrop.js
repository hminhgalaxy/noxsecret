/* Nox AI — hình GIỌT NƯỚC vẽ hoàn toàn bằng code (không dùng tệp ảnh). Dùng chung cho nút Nox AI ở góc màn hình và khung xem trước của trang Dev › Nox AI.
   Màu, cỡ, mắt, nụ cười, hiệu ứng… đều do CSS đọc từ các thuộc tính data-skd-* và biến --skd-* mà ailook.js đặt (xem assets/css/skdrop.css).
   uid: mỗi bản vẽ trên cùng một trang cần id riêng cho dải màu (tránh trùng id khi vừa có nút thật vừa có khung xem trước). */
export const DROP_PATH = "M50 5C58 22 86 50 86 80A36 36 0 0 1 14 80C14 50 42 22 50 5Z";

export function dropSVG(uid = "m") {
  const g = "skdG" + uid;
  return `<svg class="sk-svg" viewBox="0 0 100 124" width="100%" height="100%" aria-hidden="true" focusable="false">
  <defs><radialGradient id="${g}" cx="36%" cy="30%" r="80%"><stop offset="0" class="skd-s1"/><stop offset=".55" class="skd-s2"/><stop offset="1" class="skd-s3"/></radialGradient></defs>
  <ellipse class="sk-shadow" cx="50" cy="119" rx="24" ry="3.4"/>
  <g class="sk-all"><g class="sk-head">
    <path class="sk-face" d="${DROP_PATH}" fill="url(#${g})"/>
    <path class="sk-depth" d="M18 96A36 36 0 0 0 82 96Q50 107 18 96Z"/>
    <path class="sk-shine" d="M25.5 75Q25.5 58 39.5 50"/><ellipse class="sk-neck" cx="45.5" cy="30" rx="2.2" ry="7" transform="rotate(24 45.5 30)"/><circle class="sk-spark" cx="30.5" cy="83" r="2"/>
    <ellipse class="sk-blush" cx="29.5" cy="92" rx="5.2" ry="3.2"/><ellipse class="sk-blush" cx="70.5" cy="92" rx="5.2" ry="3.2"/>
    <g class="sk-eyes">
      <g class="sk-eye sk-ed"><circle class="sk-ball" cx="39" cy="81" r="4.7"/><circle class="sk-glint" cx="37.5" cy="79.3" r="1.5"/></g>
      <g class="sk-eye sk-ed"><circle class="sk-ball" cx="61" cy="81" r="4.7"/><circle class="sk-glint" cx="59.5" cy="79.3" r="1.5"/></g>
      <g class="sk-eye sk-eo"><ellipse class="sk-ball" cx="39" cy="80" rx="4" ry="7.2"/><circle class="sk-glint" cx="37.7" cy="76.6" r="1.6"/></g>
      <g class="sk-eye sk-eo"><ellipse class="sk-ball" cx="61" cy="80" rx="4" ry="7.2"/><circle class="sk-glint" cx="59.7" cy="76.6" r="1.6"/></g>
      <path class="sk-joy" d="M33 84Q39 74.5 45 84"/><path class="sk-joy" d="M55 84Q61 74.5 67 84"/>
    </g>
    <path class="sk-m sk-mSmile sk-sm-soft" d="M42 94Q50 101 58 94"/><path class="sk-m sk-mSmile sk-sm-wide" d="M36 92Q50 109 64 92"/><path class="sk-m sk-mSmile sk-sm-cat" d="M38 93Q44 100.5 50 94Q56 100.5 62 93"/>
    <path class="sk-m sk-mFlat" d="M43 96Q50 94.4 57 96"/><path class="sk-m sk-mOpen" d="M41 93Q50 108 59 93Q50 97.5 41 93Z"/>
  </g></g></svg>`;
}
/* Lớp hiệu ứng (gợn nước, chấm xoay, lấp lánh, bong bóng, bắn nước) — chỉ là các chấm CSS, chọn kiểu bằng data-skd-think / data-skd-happy */
export const FX = `<span class="sk-fx" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>`;
export const CLOUD = `<span class="sk-cloud" aria-hidden="true"><i class="sk-c1"></i><i class="sk-c2"></i><span class="sk-c3"><b></b><b></b><b></b></span></span>`;
/* "Mặt kính" của giọt (chỉ hiện ở Nox Liquid): hình tròn đúng phần bụng giọt, được gắn khúc xạ thật */
export const GLASS = `<span class="sk-glass" aria-hidden="true"></span>`;
/* Toàn bộ ruột của nút Nox AI */
export const dropInner = uid => GLASS + dropSVG(uid) + FX + CLOUD;
