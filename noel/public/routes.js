export const routes = {
  home: ["", "Trang chủ", "house"],
  shop: ["shop", "Cửa hàng", "store"],
  wallet: ["nap-tien", "Nạp tiền", "wallet"],
  payment: ["thanh-toan", "Thanh toán chuyển khoản", "qr-code"],
  orders: ["don-mua", "Đơn mua", "shopping-bag"],
  profile: ["ca-nhan", "Cá nhân", "user"],
  login: ["login", "Đăng nhập", "log-in"],
  register: ["register", "Đăng ký", "circle-user"],
  reset: ["forgot-password", "Quên mật khẩu", "shield-check"],
  help: ["ho-tro", "Hướng dẫn & hỗ trợ", "book-open"],
  news: ["tin-tuc", "Tin tức", "sparkles"],
  sitemap: ["sitemap", "Sơ đồ trang", "network"],
  preferences: ["cai-dat","Cài đặt","settings-2"],
  notifications: ["thong-bao","Thông báo","bell"],
  promos: ["ma-giam-gia","Mã giảm giá","ticket"],
  dev: ["dev", "Quản trị", "settings"],
};
export const url = (id) =>
  id.startsWith("item/")
    ? "/noel/shop?acc=" + encodeURIComponent(id.slice(5))
    : id.startsWith("payment/")
      ? "/noel/thanh-toan?lenh=" + encodeURIComponent(id.slice(8))
      : routes[id]
        ? "/noel" + (routes[id][0] ? "/" + routes[id][0] : "")
        : "/noel";
export function current() {
  if (location.hash) return location.hash.slice(1).split("/");
  const slug = location.pathname
    .slice(5)
    .replace(/\/index.html$/, "")
    .replaceAll("/", "");
  let id = Object.keys(routes).find((k) => routes[k][0] === slug) || "404";
  const item = new URLSearchParams(location.search).get("acc");
  const order = new URLSearchParams(location.search).get("lenh");
  if (id === "payment") return ["payment", order || ""];
  return id === "shop" && item ? ["item", item] : [id];
}
export function sitemap({ s, icon }) {
  return (
    "<h2>" +
    icon("network") +
    'Sơ đồ trang</h2><div class="site-grid">' +
    Object.entries(routes)
      .filter(([k]) => k !== "payment" && (k !== "promos" || s.admin) && (k !== "dev" || s.admin || s.editor))
      .map(
        ([k, [, t, i]]) =>
          `<a class="panel line" href="${url(k)}"><span class="row">${icon(i)} ${t}</span>${icon("chevron-right")}</a>`,
      )
      .join("") +
    "</div>"
  );
}
export function accountPage(m, { form, input, icon }, brand) {
  const sign = m === "login",
    up = m === "register";
  const heading = sign
    ? "Chào mừng trở lại"
    : up
      ? "Tạo tài khoản"
      : "Đặt lại mật khẩu";
  const tabs =
    sign || up
      ? `<div class="auth-switch"><a class="${sign ? "current" : ""}" href="/noel/login">Đăng nhập</a><a class="${up ? "current" : ""}" href="/noel/register">Đăng ký</a></div>`
      : "";
  const fields =
    (up
      ? input(
          "name",
          "Tên hiển thị",
          "",
          "autocomplete=name maxlength=60 required",
        )
      : "") +
    input("email", "Email", "", "type=email autocomplete=email required") +
    (m === "reset"
      ? ""
      : `<div class="secret-field">${input("password", "Mật khẩu", "", "type=password required maxlength=128 minlength=" + (up ? "8 autocomplete=new-password" : "6 autocomplete=current-password"))}<button type="button" data-act="reveal" aria-label="Hiện mật khẩu">${icon("eye")}</button></div>`) +
    (sign
      ? '<a class="forgot" href="/noel/forgot-password">Quên mật khẩu?</a>'
      : up
        ? "<small>Tối thiểu 8 ký tự. Bạn sẽ nhận thư xác minh email.</small>"
        : "") +
    '<div class="verify-box"><div id="captcha"></div><div id="verify-state" role="status"><i class="spinner"></i> Đang tải xác minh…</div></div>';
  return `<section class="auth-page panel"><aside class="winter"><div class="scene"></div>${brand()}</aside>
  <div class="stack auth-contents">${tabs}<h2>${heading}</h2>
  ${sign ? '<div class="google-wrap"><div id="identity-button"></div><div id="google-state" role="status"><i class="spinner"></i> Đang tải Google…</div></div><div class="auth-divider">hoặc dùng email</div>' : ""}
  ${form("auth", fields, sign ? "Đăng nhập" : up ? "Đăng ký" : "Gửi liên kết đặt lại")}
  ${sign ? '<small class="auth-note">Chưa có tài khoản? <a href="/noel/register">Đăng ký</a></small>' : '<a class="auth-note" href="/noel/login">Quay lại đăng nhập</a>'}
  </div></section>`;
}
