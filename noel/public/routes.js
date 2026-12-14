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
  const slug = location.pathname.slice(5)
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
      .filter(([k]) => k !== "payment" && (k !== "dev" || s.admin || s.editor))
      .map(
        ([k, [, t, i]]) =>
          `<a class="panel line" href="${url(k)}"><span class="row">${icon(i)} ${t}</span>${icon("chevron-right")}</a>`,
      )
      .join("") +
    "</div>"
  );
}
export function accountPage(m, { form, input, btn, demo, icon }, brand) {
  const heading = routes[m][1];
  return `<section class="auth-page panel"><aside class="winter"><div class="scene"></div><div>${brand()}</div></aside><div class="stack"><h2>${heading}</h2>
 ${demo ? "<small>Bản xem thử không thu thập email hoặc mật khẩu. Đăng nhập Google và CAPTCHA hoạt động khi kết nối máy chủ đã cấu hình.</small>" + btn("switch", "Chọn tài khoản demo", "primary", "user") : ""}
 ${form("auth", (m === "register" ? input("name", "Tên hiển thị", "", "autocomplete=name maxlength=60 required") : "") + input("email", "Email", "", "type=email autocomplete=email required") + (m === "reset" ? "" : input("password", "Mật khẩu", "", "type=password required minlength=" + (m === "register" ? "8 autocomplete=new-password" : "6 autocomplete=current-password"))) + (demo ? "" : '<div id="captcha"></div>'), m === "reset" ? "Gửi liên kết đặt lại" : heading).replace("<form ", demo ? "<form inert " : "<form ")}
 ${m === "login" ? (demo ? "" : '<div id="google"></div>') + '<div class="line"><a href="/noel/register">Tạo tài khoản</a><a href="/noel/forgot-password">Quên mật khẩu?</a></div>' : '<a href="/noel/login">Quay lại đăng nhập</a>'}</div></section>`;
}

