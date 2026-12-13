export async function drawQR(d, { api, $, e }) {
  const node = $("#vietqr");
  if (!node) return;
  try {
    const { url, checkout } = await api.api("qr", { id: d.id });
    if (!node.isConnected) return;
    const paint = () => {
      if (!node.isConnected) return;
      if (Date.now() >= d.expires) {
        node.innerHTML = "<small>Đã hết hạn. Hãy tạo lệnh mới.</small>";
        return;
      }
      node.innerHTML = `<div class="qr-paper"><img class="matrix" alt="VietQR cho lệnh ${e(d.id)}" src="${e(url)}"></div><a class="download" download="VietQR-${e(d.id)}.gif" href="${e(url)}">Tải mã QR</a>${checkout ? `<br><a class="download" href="${e(checkout)}" target="_blank" rel="noopener noreferrer">Mở trang thanh toán payOS</a>` : ""}`;
      setTimeout(
        () => {
          if (node.isConnected)
            node.innerHTML = "<small>Lệnh đã hết hạn.</small>";
        },
        Math.max(0, d.expires - Date.now()),
      );
    };
    paint();
  } catch (error) {
    node.textContent = error.message || "Chưa tạo được QR. Hãy tải lại lệnh.";
  }
}
