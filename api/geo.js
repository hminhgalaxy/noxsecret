/* Dò quốc gia của khách để chọn ngôn ngữ giao diện lần đầu (Cài đặt › Ngôn ngữ › Tự động).
   Vercel đã gắn sẵn quốc gia vào header x-vercel-ip-country nên KHÔNG gọi dịch vụ bên ngoài, KHÔNG lưu IP, không ghi gì ở máy chủ.
   Quốc gia có bản dịch → ngôn ngữ đó; quốc gia chưa hỗ trợ → English. Không biết quốc gia (chạy thử trên máy) → lang rỗng để trình duyệt tự dùng ngôn ngữ của nó. */
const BY_COUNTRY = { VN: "vi" };
module.exports = (req, res) => {
  const raw = String((req.headers && req.headers["x-vercel-ip-country"]) || "").trim().toUpperCase().slice(0, 2);
  const country = /^[A-Z]{2}$/.test(raw) ? raw : "";
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "private, max-age=600");
  res.setHeader("X-Robots-Tag", "noindex");
  res.statusCode = 200;
  res.end(JSON.stringify({ country, lang: country ? BY_COUNTRY[country] || "en" : "" }));
};
module.exports.BY_COUNTRY = BY_COUNTRY;
