// Keep the one-time code out of history, snapshots and analytics.
let code = "",
  step = "request",
  recipient = "";
if (
  location.pathname === "/noel/forgot-password" &&
  location.hash.startsWith("#recover=")
) {
  code = new URLSearchParams(location.hash.slice(1)).get("recover") || "";
  history.replaceState({}, "", location.pathname);
  step = code ? "checking" : "invalid";
}
export function leaveRecovery() {
  step = "request";
  recipient = code = "";
}
export function sent(email) {
  step = "sent";
  recipient = email.trim().replace(/^(.).*(@.*)$/u, "$1•••$2");
}
export function passwordFields({ icon, input }, old = false) {
  const field = (name, label, existing = false) =>
    '<div class="secret-field">' +
    input(
      name,
      label,
      "",
      "required type=password maxlength=128 " +
        (existing
          ? "autocomplete=current-password"
          : "minlength=8 autocomplete=new-password"),
    ) +
    '<button type="button" data-act="reveal" aria-label="Hiện mật khẩu">' +
    icon("eye") +
    "</button></div>";
  return (
    (old ? field("old", "Mật khẩu hiện tại", true) : "") +
    field("password", "Mật khẩu mới") +
    '<small class="pw-hint">Dùng ít nhất 8 ký tự và tránh dùng lại mật khẩu cũ.</small>' +
    field("confirm", "Xác nhận mật khẩu mới") +
    '<small role="status" class="pw-match"></small>'
  );
}
document.addEventListener("input", (ev) => {
  const f = ev.target.form,
    status = f?.querySelector(".pw-match");
  if (!status) return;
  const confirm = f.elements.namedItem("confirm").value;
  status.textContent = !confirm
    ? ""
    : confirm === f.elements.namedItem("password").value
      ? "Mật khẩu trùng khớp."
      : "Hai mật khẩu chưa khớp.";
});
export function recovery(k, brand) {
  const { form, icon, input, btn, e } = k;
  const retry = btn("reset-again", "Gửi yêu cầu mới", "", "mail");
  const [symbol, title, message, controls] = {
    request: [
      "lock-keyhole",
      "Đặt lại mật khẩu",
      "Nhập email bạn dùng cho Noxeras. Chúng mình sẽ gửi liên kết để bạn tạo mật khẩu mới.",
      form(
        "auth",
        input(
          "email",
          "Email tài khoản",
          "",
          "required type=email autocomplete=email maxlength=254 placeholder=ban@example.com",
        ) +
          '<div class="verify-box"><div id="captcha"></div><div id="verify-state" role="status"><i class="spinner"></i> Đang tải xác minh…</div></div>',
        "Gửi liên kết qua email",
      ),
    ],
    sent: [
      "mail",
      "Kiểm tra hộp thư",
      "Nếu " +
        e(recipient) +
        " đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu. Hãy kiểm tra cả thư rác.",
      '<div class="nx-mail-note">Chỉ mở liên kết trong thư mới nhất. Đừng chuyển tiếp thư này cho người khác.</div>' +
        retry,
    ],
    checking: [
      "shield-check",
      "Đang kiểm tra liên kết",
      "Vui lòng đợi trong giây lát.",
      '<i role="status" class="spinner" data-check-link></i>',
    ],
    invalid: [
      "lock-keyhole",
      "Liên kết không còn hiệu lực",
      "Liên kết đã hết hạn hoặc đã được dùng. Hãy yêu cầu một liên kết mới.",
      retry,
    ],
    offline: [
      "mail",
      "Chưa kiểm tra được liên kết",
      "Kiểm tra kết nối rồi thử lại.",
      btn("retry-link", "Thử lại"),
    ],
    edit: [
      "shield-check",
      "Tạo mật khẩu mới",
      "Chọn một mật khẩu riêng cho tài khoản Noxeras của bạn.",
      form("finish-reset", passwordFields(k), "Lưu mật khẩu mới"),
    ],
    done: [
      "circle-check",
      "Đã đổi mật khẩu",
      "Bạn có thể đăng nhập lại bằng mật khẩu mới.",
      btn("login", "Đăng nhập", "primary"),
    ],
  }[step];
  return (
    '<section class="auth-page panel nx-recovery"><aside class="winter"><div class="scene"></div>' +
    brand() +
    '</aside><div class="stack auth-contents"><div class="nx-key">' +
    icon(symbol) +
    "</div><div><h2>" +
    title +
    "</h2><p>" +
    message +
    "</p></div>" +
    controls +
    (step === "done"
      ? ""
      : '<a class="auth-note" href="/noel/login">← Quay lại đăng nhập</a>') +
    "</div></section>"
  );
}
export async function checkLink(api, render) {
  if (!code || !document.querySelector("[data-check-link]")) return;
  const pending = code;
  try {
    await api.resetAction(pending);
    if (code !== pending) return;
    step = "edit";
  } catch (err) {
    if (code !== pending) return;
    step = err.invalid ? "invalid" : "offline";
  }
  render();
}
export function retryLink() {
  if (code) step = "checking";
}
export async function finishReset(api, b, render) {
  if (!code || step !== "edit") return;
  const pending = code;
  try {
    await api.resetAction(code, b.password);
  } catch (err) {
    if (code !== pending) return;
    if (!err.invalid) throw err;
    step = "invalid";
    code = "";
    render();
    return;
  }
  if (code === pending) {
    step = "done";
    code = "";
    render();
  }
}
