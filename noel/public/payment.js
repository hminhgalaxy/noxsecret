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
      node.innerHTML = `<div class="qr-paper"><img class="matrix" alt="VietQR cho lệnh ${e(d.id)}" src="${e(url)}"></div><a class="download" download="VietQR-${e(d.id)}.gif" href="${e(url)}">Tải mã QR</a>${checkout ? `<br><a class="download" href="${e(checkout)}" target="_blank" rel="noopener noreferrer">Mở trang thanh toán chính thức</a>` : ""}`;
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

export function paymentPage(d, { e, money, date, copy, btn, icon, me }) {
  if (!d) return '<section class="panel stack pay-shell"><h2>Không tìm thấy lệnh thanh toán</h2><p>Hãy chọn một lệnh nạp của chính bạn trong ví.</p>'+btn("go:wallet","Về ví","primary")+'</section>';
  const r = d.receiver || {};
  const active = d.status === "pending" && !!d.link && !d.late && Date.now() < d.expires;
  const fulfilled = d.status === "approved";
  const review = d.status === "review";
  const title = fulfilled ? "Thanh toán thành công" : active ? "Chờ chuyển khoản" : review ? "Đang đối soát" : "Lệnh không còn hiệu lực";
  const detail = fulfilled ? "Số tiền đã được cộng vào ví Noxeras của bạn." : active ? "Tự động xác nhận sau khi nhận tiền. Giữ nguyên số tiền và nội dung chuyển khoản." : review ? "Không chuyển thêm tiền. Hệ thống đang kiểm tra giao dịch đã gửi." : "Không chuyển tiền vào mã đã hết hạn.";
  const field = (label,value,canCopy = false) => '<div class="pay-field"><div><small>'+e(label)+'</small><b>'+e(value || "—")+'</b></div>'+(canCopy ? copy(value) : "")+'</div>';
  const qr = '<section class="panel pay-qr"><h3>Quét mã VietQR</h3><div id="vietqr"><span class="spinner"></span> Đang tải mã QR…</div><div class="pay-countdown">'+icon("clock")+'<span>Hạn: '+e(date(d.expires))+'</span></div><small>Mã chỉ dành cho lệnh này. Không dùng lại cho lệnh khác.</small></section>';
  const receipt = '<section class="panel pay-receipt"><div class="pay-receipt-icon">'+icon(fulfilled ? "circle-check" : "clock")+'</div><small>'+(fulfilled ? "ĐÃ CỘNG VÀO VÍ" : "GIÁ TRỊ LỆNH")+'</small><strong>'+money(d.amount)+'</strong><p>'+(fulfilled ? "Số dư mới: "+money(me.balance) : "Vui lòng chờ kết quả đối soát.")+'</p>'+(d.reason?'<small>'+e(d.reason.replace(/payos|firebase/gi,"hệ thống"))+'</small>':"")+'</section>';
  return '<div class="pay-shell">'+
    '<div class="pay-top"><a class="pay-back" href="/noel/nap-tien">'+icon("chevron-left")+' Về ví nạp tiền</a><span class="pay-secure">'+icon("shield-check")+' Thanh toán bảo mật</span></div>'+
    '<div class="pay-heading"><h1>Thanh toán chuyển khoản</h1><p>Mã lệnh <b>'+e(d.id)+'</b></p></div>'+
    '<section class="panel pay-status '+(fulfilled ? "pay-success" : "")+'" role="status"><div class="pay-state-icon">'+icon(fulfilled ? "circle-check" : "clock")+'</div><div><h2>'+title+'</h2><p>'+detail+'</p><small id="pay-poll-message">'+(fulfilled ? "Đã xác nhận thanh toán" : "")+'</small></div></section>'+
    '<div class="pay-layout">'+(active ? qr : receipt)+'<section class="panel pay-info">'+
    '<div class="pay-total"><small>Số tiền '+(fulfilled ? "đã nạp" : "cần chuyển")+'</small><strong>'+money(d.amount)+'</strong>'+(active?copy(d.amount):"")+'</div>'+
    field("Ngân hàng",r.bank==="970422"?"MB Bank":r.bank)+field("Tên tài khoản nhận",r.owner)+field(r.settlementAccount?"Số tài khoản định danh":"Số tài khoản",r.account,active)+field("Nội dung chuyển khoản",d.description||d.id,active)+
    '<div class="pay-advice">'+icon("shield-check")+'<span>'+(fulfilled?"Giao dịch đã được xác minh. Không cần thanh toán lại.":"Đối chiếu tên người nhận, số tiền và nội dung trong ứng dụng ngân hàng. Không chuyển nếu thông tin khác.")+'</span></div>'+
    (!fulfilled&&d.link&&["pending","review"].includes(d.status)?btn("checkpay:"+d.id,"Kiểm tra thanh toán","primary","refresh-cw"):btn("go:wallet","Quay lại ví","primary","wallet"))+
    '<small>Chỉ cộng tiền sau khi giao dịch được xác nhận đúng lệnh. Thời gian xử lý phụ thuộc ngân hàng.</small></section></div>'+
    '<div class="pay-footer"><a href="/noel/don-mua">Lịch sử giao dịch</a><a href="/noel/ho-tro">Cần hỗ trợ?</a></div></div>';
}


