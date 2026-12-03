/* Cửa sổ nổi bóp/giãn nhẹ theo vận tốc khi kéo (như kính dẻo): đưa vận tốc kéo vào, trả về cleanup. el nhận biến --sqx --sqy --sqr. */
import { makeSpring } from "./spring.js";
export function jelly(el) {
  const sx = makeSpring(0, { k: 260, c: 11, eps: .002, onUpdate: v => { const a = Math.max(-.22, Math.min(.22, v)); el.style.setProperty("--sqx", (1 + Math.abs(a)).toFixed(3)); el.style.setProperty("--sqy", (1 - Math.abs(a) * .7).toFixed(3)); el.style.setProperty("--sqr", (a * 14).toFixed(2) + "deg"); } });
  return { push(vx) { sx.to(Math.max(-.22, Math.min(.22, vx / 3200)), true); sx.to(0); }, release() { sx.to(0); }, stop() { sx.stop(); el.style.removeProperty("--sqx"); el.style.removeProperty("--sqy"); el.style.removeProperty("--sqr"); } };
}
