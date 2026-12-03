/* Ảnh minh họa cho bản cập nhật Nox OS: chọn từ máy → thu nhỏ → JPEG (data URL) vừa đủ nhỏ để lưu ở nox_osimg (≤ 260000 ký tự). */
export const OS_IMG_MAX = 260000;
const loadImg = file => new Promise((res, rej) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error("Không đọc được ảnh này.")); }; i.src = u; });
export async function fileToOsImage(file) {
  if (!file || !/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) throw new Error("Hãy chọn ảnh JPG, PNG, WebP hoặc GIF.");
  if (file.size > 12 * 1024 * 1024) throw new Error("Ảnh quá lớn (tối đa 12 MB).");
  const img = await loadImg(file);
  for (const w of [960, 800, 640, 480]) {
    const sc = Math.min(1, w / img.naturalWidth), cw = Math.max(1, Math.round(img.naturalWidth * sc)), ch = Math.max(1, Math.round(img.naturalHeight * sc));
    const c = document.createElement("canvas"); c.width = cw; c.height = ch; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cw, ch); g.drawImage(img, 0, 0, cw, ch);
    for (let q = .84; q >= .46; q -= .1) { const d = c.toDataURL("image/jpeg", q); if (d.length <= OS_IMG_MAX - 2000) return d; }
  }
  throw new Error("Không thu nhỏ được ảnh xuống đủ nhẹ. Hãy chọn ảnh khác.");
}
