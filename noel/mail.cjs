// Optional transactional delivery. Keep the existing Firebase transport available.
const escape = (value) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
function template(link, verify) {
  const title = verify ? "Xác minh email" : "Đặt lại mật khẩu";
  const message = verify
    ? "Chào mừng bạn đến với Noxeras. Xác minh địa chỉ email này để hoàn tất đăng ký."
    : "Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản Noxeras. Nhấn nút bên dưới để chọn mật khẩu mới.";
  const action = verify ? "Xác minh email" : "Tạo mật khẩu mới";
  const note = verify
    ? "Nếu bạn không đăng ký tài khoản, hãy bỏ qua thư này."
    : "Nếu bạn không yêu cầu, hãy bỏ qua thư này. Mật khẩu của bạn sẽ không thay đổi.";
  const safe = escape(link);
  return {
    subject: title + " · Noxeras",
    text:
      "NOXERAS\n\n" +
      message +
      "\n\n" +
      action +
      ": " +
      link +
      "\n\nKhông chia sẻ liên kết này. " +
      note,
    html: `<!doctype html><html lang="vi"><body style="background:#f4f4f3;margin:0;padding:32px 14px;font:16px/1.65 Arial,sans-serif;color:#171717">
    <div style="max-width:500px;margin:auto;background:white;border:1px solid #e5e5e5;border-radius:22px;overflow:hidden">
    <div style="background:#101010;padding:22px 28px;color:white;font-size:20px;font-weight:bold;letter-spacing:3px">NOXERAS</div>
    <div style="padding:26px"><h1 style="margin:0 0 16px;font-size:25px;line-height:1.25">${title}</h1>
    <p>${message}</p><a href="${safe}" style="display:inline-block;padding:13px 22px;margin:8px 0;background:#111;color:white;font-weight:bold;text-decoration:none;border-radius:12px">${action} &rarr;</a>
    <p style="color:#555;font-size:14px">Liên kết chỉ dùng một lần. Không chuyển tiếp thư này cho người khác.</p>
    <p style="border-top:1px solid #eee;padding-top:18px;color:#666;font-size:13px">${note}</p>
    <p style="font-size:12px;color:#777">Nếu nút không hoạt động, hãy <a style="color:#222" href="${safe}">mở liên kết tại đây</a>.</p></div></div></body></html>`,
  };
}
async function deliver(auth, email, verify, origin) {
  const { RESEND_API_KEY: key, NOXERAS_MAIL_FROM: from } = process.env;
  if (!key || !from || !origin.startsWith("https://")) return false;
  try {
    let link;
    if (verify) link = await auth.generateEmailVerificationLink(email);
    else {
      const url = new URL(await auth.generatePasswordResetLink(email));
      const code = url.searchParams.get("oobCode");
      if (!code) return false;
      link =
        origin + "/noel/forgot-password#recover=" + encodeURIComponent(code);
    }
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [email], ...template(link, verify) }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
module.exports = { deliver };
