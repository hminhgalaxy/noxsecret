/* Thương hiệu duy nhất: Noxeras (noxeras.xyz) · Nox AI · Nox OS · Nox Coin (NC) · Nox Liquid.
   Mọi nơi cần gọi tên web / trợ lý / hệ điều hành / xu / giao diện kính phải lấy từ đây, không viết cứng. */
export const BRAND = { id: "nox", web: "Noxeras", short: "Nox", ai: "Nox AI", os: "Nox OS", coin: "Nox Coin", coinShort: "NC", liquid: "Nox Liquid", mission: "Missions", domain: "noxeras.xyz", url: "https://noxeras.xyz" };
export const brandId = () => BRAND.id;
export const brand = () => BRAND;
/* tiện dụng: định dạng số xu — luôn "1,250 NC", không dùng ₫ hay VND */
export const fmtCoin = n => (Number.isFinite(Number(n)) ? Math.round(Number(n)).toLocaleString("en-US") : "0") + " " + BRAND.coinShort;
