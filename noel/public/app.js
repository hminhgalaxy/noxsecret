import { makeHub } from "./hub.js";
import { createSupport } from "./support.js";
import { routes, current, url, sitemap, accountPage } from "./routes.js";
import { drawQR, paymentPage } from "./payment.js";
import { winter, toggleSnow, controlLabel } from "./snow.js";
import icons from "./icons.js";
import * as api from "./api.js";
import { adminPage, adminClick, adminSubmit } from "./admin.js";
const $ = (s) => document.querySelector(s),
  dialog = $("dialog"),
  demo = api.demo;
const e = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (n) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24">${icons[n] || ""}</svg>`;
const money = (v) => Number(v).toLocaleString("vi-VN") + "đ",
  date = (v) =>
    new Date(v).toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      dateStyle: "short",
      timeStyle: "short",
    });
const btn = (a, t, c = "", i = "") =>
  `<button type="button" class="${c}" data-act="${e(a)}">${i ? icon(i) : ""}${t}</button>`;
const input = (name, label, value = "", attrs = "") =>
  `<label>${label}<input name="${name}" value="${e(value)}" ${attrs}></label>`;
const select = (name, label, opts, v = "") =>
  `<label>${label}<select name="${name}">${opts.map(([id, t]) => `<option value="${e(id)}" ${v == id ? "selected" : ""}>${e(t)}</option>`).join("")}</select></label>`;
const copy = (v) =>
  `<button type="button" class="square" aria-label="Sao chép" data-act="copy" data-value="${e(v)}">${icon("copy")}</button>`;
const form = (op, inner, t) =>
  `<form data-op="${op}" class="stack">${inner}<button class="primary">${t}</button></form>`;
const status = {
  pending: "Đang chờ",
  review: "Cần kiểm tra",
  approved: "Đã cộng ví",
  rejected: "Từ chối",
  sale: "Đang bán",
  sold: "Đã bán",
  paid: "Đã mua",
  refunded: "Đã hoàn",
  draft: "Bản nháp",
  hidden: "Đã ẩn",
};
const labels = {
  deposit: "Nạp tiền",
  review: "Yêu cầu kiểm tra",
  buy: "Mua tài khoản",
  adjust: "Điều chỉnh",
  refund: "Hoàn tiền",
  login: "Đăng nhập",
  logout: "Đăng xuất",
  profile: "Cập nhật hồ sơ",
  delivery: "Xem bàn giao",
  approve: "Duyệt nạp",
  reject: "Từ chối",
  category: "Danh mục",
  item: "Sản phẩm",
  settings: "Cài đặt",
  block: "Quyền mua",
  import: "Nhập CSV",
  role: "Phân quyền",
  post: "Bài viết",
  removePost: "Xóa bài viết",
  content: "Nội dung",
  upload: "Tải ảnh",
};
const nav = [
  ["home", "Trang chủ", "house"],
  ["shop", "Cửa hàng", "store"],
  ["wallet", "Nạp tiền", "wallet"],
  ["orders", "Đơn mua", "shopping-bag"],
  ["profile", "Cá nhân", "user"],
];
let s,
  me,
  page,
  slide = 0,
  filters = {},
  cat = "",
  pg = 1,
  query = "",
  tab = "orders",
  likes = [],
  pending = false,
  timer,
  selected,
  mode = "login";
let paymentTimer, paymentGeneration=0;
const hub=makeHub({get:()=>s,api:api.api,modal,close,go,btn,e,icon,money,date,form,input,toast,err,labels});
const support=createSupport({api:api.api,state:()=>s,login:()=>login("login"),icon,e});
const empty = (t) => `<p class="empty">${t || "Chưa có dữ liệu."}</p>`;
function toast(t) {
  let box = $("#toast");
  (dialog.open ? dialog : document.body).append(box);
  box.textContent = t;
  box.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove("show"), 4000);
}
function close() {
  hub.stop();
  if ($("#toast")) document.body.append($("#toast"));
  dialog.close();
  dialog.innerHTML = "";
}
function modal(title, html, wide = false) {
  close();
  dialog.className = wide ? "wide" : "";
  dialog.innerHTML = `<div class="line"><h2>${title}</h2>${btn("close", '<span class="sr">Đóng</span>', "square", "x")}</div>${html}`;
  dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.oncancel = (ev) => {
  ev.preventDefault();
  close();
};
function set(data) {
  s = data;
  me = s.me;
  support.update();
  likes = JSON.parse(
    localStorage.getItem("fav-" + (me?.uid || "guest")) || "[]",
  );
}
const codeStatus = (d) =>
  d.status === "pending" && d.late ? "Hết hạn" : status[d.status];
function brand() {
  return `<a href="#home" class="logo"><span class="brand-spark" aria-hidden="true"></span><img src="${e(s.settings.logo || "/assets/noel/img/logo.svg")}" alt="Noxeras"></a>`;
}
function header() {
  const link = ([id, t, i], mobile = false) =>
    `<a href="#${id}" class="${page === id ? "active" : ""}">${mobile ? icon(i) : ""}${mobile && id === "shop" ? "Shop" : t}</a>`;
  $("header").innerHTML =
    `<div class="wrap bar">${brand()}<nav>${[...nav.slice(0, 3), ["help", "Hỗ trợ"]].map((v) => link(v)).join("")}</nav>
 <form class="search" data-op="search">${icon("search")}<input name="q" aria-label="Tìm tài khoản" placeholder="Tìm tài khoản..." value="${e(query)}"></form>
 ${btn("search", '<span class="sr">Tìm kiếm</span>', "mobile-search square", "search")}
 ${btn("notifications",'<span class="sr">Thông báo</span>',"notice-trigger","bell")}${s.admin||s.editor?btn("dashboard",'<span class="sr">Quản trị nhanh</span>',"dash-trigger","layout-dashboard"):""}<button type="button" class="snow-btn" data-act="snow" title="${controlLabel()}" aria-label="${controlLabel()}">${icon("snowflake")}</button>${me ? `<a class="balance" href="#wallet">${icon("wallet")}${money(me.balance)}<b>+</b></a><button class="avatar" data-act="menu" aria-label="Menu tài khoản">${hub.avatar()}</button>` : btn("register","Đăng ký","signup-link")+btn("login", "Đăng nhập", "primary", "user")}</div>`;
  $("#mobile").innerHTML = nav.map((v) => link(v, true)).join("");
  $("footer").innerHTML =
    `<div class="wrap line">${brand()}<a href="#sitemap">Sơ đồ trang</a>${me?'<a href="#profile">Cá nhân</a>':'<a href="#login">Đăng nhập</a><a href="#register">Đăng ký</a>'}<a href="#news">Tin tức</a><a href="#help">Hướng dẫn & chính sách</a><a href="#help">${e(s.settings.contact || "Liên hệ hỗ trợ")}</a>${demo ? btn("switch", "Bản demo · Đổi tài khoản") : ""}</div>`;
}
function hero() {
  const a = s.settings,
    slides = [
      [
        a.title ? e(a.title) : "Noxeras",
        e(
          a.subtitle ||
            "Chọn tài khoản theo cấp độ, vật phẩm và ngân sách.",
        ),
        "Khám phá shop",
        "shop",
        "shopping-bag",
      ],
      [
        "Nạp tiền vào ví",
        "Chọn mức nạp, tạo mã QR và theo dõi số dư trong ví.",
        "Nạp tiền",
        "wallet",
        "wallet",
      ],
      [
        "Hướng dẫn <em>mua acc</em>",
        "Xem cách chọn tài khoản và nhận thông tin bàn giao.",
        "Xem hướng dẫn",
        "help",
        "book-open",
      ],
    ];
  const [title, desc, t, to, i] = slides[slide];
  return `<section class="hero winter">${a.banner ? `<img src="${e(a.banner)}" alt="">` : '<div class="scene" aria-hidden="true"></div>'}<div class="hero-content"><div class="kicker">${icon("snowflake")} MÙA GIÁNG SINH ${demo ? '<span class="sample">DEMO</span>' : ""}</div><h1>${title}</h1><p>${desc}</p><div class="row">${btn("go:" + to, t, "primary", i)}${btn(slide ? "go:shop" : "go:wallet", slide ? "Cửa hàng" : "Nạp tiền", "glass", slide ? "store" : "wallet")}</div></div>
 <div class="dots">${slides.map((v, i) => btn("slide:" + i, `<span class="sr">Trang ${i + 1}</span>`, i === slide ? "on" : "")).join("")}</div></section>`;
}
const cats = () =>
  s.categories.filter((c) => !c.hidden).sort((a, b) => a.rank - b.rank);
const products = () =>
  s.items.filter(
    (p) =>
      ["sale", "sold"].includes(p.status) && cats().some((c) => c.id === p.cat),
  );
function symbol(p) {
  const n = ["Kitsune", "Dragon", "Shadow", "Leopard"].indexOf(p.fruit);
  return `<div class="sigil color${n}">${icon(["origami", "flame", "ghost", "cat"][n] || "gem")}</div>`;
}
function news(limit) {
  const posts = s.posts.filter((x) => !x.hidden).slice(0, limit || undefined);
  return !posts.length && limit
    ? ""
    : `<section class="stack panel"><h2>${icon("sparkles")} Tin tức</h2>${posts.map((p) => `<details open><summary>${e(p.title)}</summary><small>${date(p.at)}</small><p>${e(p.body)}</p></details>`).join("") || empty("Chưa có bài viết.")}</section>`;
}
function card(p) {
  return `<article class="card"><a href="#item/${p.id}"><div class="cover ${p.images.length ? "" : "plain"}">${p.images.length ? `<img loading="lazy" alt="" src="${e(p.images[0])}">` : symbol(p)}<span>#${p.id}</span></div><div class="body"><h3>${e(p.name)}</h3><div class="meta">${icon("layers")} Lv. ${p.level}<i></i>${icon("waves")} Sea ${p.sea}</div><div class="line price">${p.status === "sold" ? "Đã bán" : money(p.price)}<b>${icon("shopping-cart")}</b></div></div></a>${btn("like:" + p.id, '<span class="sr">Yêu thích</span>', "heart " + (likes.includes(p.id) ? "liked" : ""), "heart")}</article>`;
}
function list() {
  let f = filters,
    home = page === "home",
    q = query.toLowerCase();
  let arr = products().filter(
    (p) =>
      (!cat || p.cat === cat) &&
      (!home || p.status === "sale") &&
      (!f.fav || likes.includes(p.id)) &&
      (!f.min || p.price >= +f.min) &&
      (!f.max || p.price <= +f.max) &&
      (!f.level || p.level >= +f.level) &&
      (!f.sea || p.sea == f.sea) &&
      (!f.status || f.status === p.status) &&
      ["fruit", "race"].every(
        (k) => !f[k] || p[k].toLowerCase().includes(f[k].toLowerCase()),
      ) &&
      [p.id, p.name, p.fruit, p.race, p.gear]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  arr.sort((a, b) =>
    f.sort === "asc"
      ? a.price - b.price
      : f.sort === "desc"
        ? b.price - a.price
        : b.created - a.created,
  );
  const featured = arr.filter((p) => p.featured),
    rows = home
      ? (featured.length && !f.sort ? featured : arr).slice(0, 4)
      : arr.slice((pg - 1) * 12, pg * 12);
  const heading = (label, i, link) =>
    `<div class="line heading"><h2>${icon(i)}${label}</h2>${link ? '<a href="#shop">Xem tất cả ' + icon("chevron-right") + "</a>" : ""}</div>`;
  return (
    heading(
      home ? "Tài khoản nổi bật" : "Cửa hàng",
      home ? "flame" : "store",
      home,
    ) +
    `<div class="controls"><div class="chips">${[{ id: "", name: "Tất cả" }, ...cats()].map((v, i) => btn("cat:" + v.id, (v.image ? `<img src="${e(v.image)}" alt="">` : "") + e(v.name), cat === v.id ? "chosen" : "", v.image ? "" : ["layout-grid", "crown", "swords", "gem", "tag"][i] || "layers")).join("")}</div>${btn("filter", "Bộ lọc" + (Object.values(f).some(Boolean) ? " •" : ""), "", "sliders-horizontal")}</div>` +
    (query ? btn("clear", e(query), "", "x") : "") +
    (rows.length
      ? `<div class="grid">${rows.map(card).join("")}</div>`
      : !products().length ? '<div class="stock-empty">'+icon("package")+'<div><b>Chưa có tài khoản đang bán</b><p>Nhắn cho shop nếu bạn đang tìm một tài khoản cụ thể.</p></div>'+btn("chat","Liên hệ shop","","headphones")+'</div>' : empty("Chưa có tài khoản phù hợp. " + btn("clear", "Đặt lại bộ lọc"))) +
    (!home && arr.length > 12
      ? `<div class="row pages">${Array.from({ length: Math.ceil(arr.length / 12) }, (_, i) => btn("page:" + i, i + 1, i + 1 === pg ? "chosen" : "")).join("")}</div>`
      : "") +
    (home && arr.length > 4
      ? heading("Tài khoản mới", "sparkles", true) +
        `<div class="grid">${arr
          .filter((p) => !rows.includes(p))
          .slice(0, 4)
          .map(card)
          .join("")}</div>`
      : "")
  );
}
function help() {
  return `<section class="panel stack"><h2>${icon("book-open")} Hướng dẫn & hỗ trợ</h2>
 <details open><summary>Mua tài khoản như thế nào?</summary><p>${e(s.settings.guide || "Đăng nhập, chọn tài khoản còn bán và kiểm tra điều kiện bàn giao. Xác nhận mua bằng số dư ví, sau đó mở Đơn mua để nhận tài khoản.")}</p></details>
 <details><summary>Nạp tiền vào ví</summary><p>Chọn số tiền và tạo lệnh. Kiểm tra người nhận, số tiền và toàn bộ nội dung chuyển khoản trước khi xác nhận ở ứng dụng ngân hàng. Mỗi lệnh chỉ dùng một lần.</p></details>
 <details><summary>Đã chuyển tiền nhưng chưa thấy số dư?</summary><p>Mở lịch sử nạp, chọn lệnh và yêu cầu kiểm tra. Ví cập nhật sau khi máy chủ xác nhận giao dịch. Giữ biên lai và mã lệnh, tránh chuyển lại.</p></details>
 <details><summary>Chính sách và bảo hành</summary><p>${e(s.settings.policy || "Chính sách chung chưa được cập nhật. Xem điều kiện trên từng sản phẩm trước khi mua.")}</p></details>
 <div class="line">${s.settings.contact?e(s.settings.contact):""}${btn("chat","Nhắn cho shop","","headphones")}</div></section>`;
}
function details(p) {
  if (!p) return empty("Không tìm thấy sản phẩm.");
  return `<a href="#shop">Cửa hàng / #${p.id}</a><section class="split panel"><div>${p.images.length ? `<img class="big" src="${e(p.images[0])}" alt="${e(p.name)}">` : '<div class="no-photo">' + symbol(p) + "<p>Chưa có ảnh sản phẩm</p></div>"}<div class="row">${p.images.map((x, i) => btn("photo:" + i, `<img src="${e(x)}" alt="Ảnh ${i + 1}">`, "thumb")).join("")}</div></div>
 <div class="stack"><h2>${e(p.name)}</h2><strong class="price">${money(p.price)}</strong><div class="pair">${Object.entries(
   {
     Level: p.level,
     Sea: p.sea,
     Tộc: p.race,
     Trái: p.fruit,
     Beli: p.beli,
     Fragments: p.fragments,
     Mastery: p.mastery,
     "Vật phẩm": p.gear,
   },
 )
   .map(([k, v]) => `<span>${k} · <b>${e(v || "—")}</b></span>`)
   .join(
     "",
   )}</div><p>${e(p.description)}</p><p>Bàn giao và bảo hành · ${e(p.warranty || "Chưa có thông tin.")}</p>${p.status === "sold" ? "<b>Đã bán</b>" : btn("buy:" + p.id, "Mua ngay", "primary", "shopping-cart")}</div></section>`;
}
function wallet() {
  let active = s.deposits.filter(
    (d) => d.uid === me.uid && ["pending", "review"].includes(d.status),
  );
  const amounts=[20000,50000,100000,200000].filter(n=>n<=s.settings.max);
  return `<h2>${icon("wallet")} Nạp tiền</h2><div class="split wallet-grid"><section class="panel stack">
  <div class="purse"><div><small>Số dư hiện tại</small><strong>${money(me.balance)}</strong></div>${icon("wallet")}</div>
  <div class="line"><small>Mã nạp cá nhân</small><b class="code">${e(me.code)}</b></div>
  <form data-op="deposit" class="stack"><b>Chọn số tiền nạp</b><div class="amount-grid">${amounts.map(n=>btn("amount:"+n,money(n),"denomination")).join("")}</div>
  <input name="amount" type="hidden" value=""><div class="line"><small>Số tiền đã chọn</small><strong id="selected-amount">—</strong></div>
  <button class="primary" type="submit" disabled>${icon("qr-code")} Tạo mã QR</button></form>
  ${!s.settings.ready?"<p>Tạm thời chưa thể nạp tiền.</p>":""}</section>
  <section class="panel stack"><div class="line"><h3>Giao dịch đang chờ</h3>${btn("sync", '<span class="sr">Cập nhật ví</span>', "square", "refresh-cw")}</div>${active.map(depositRow).join("") || empty("Bạn chưa có lệnh chờ.")}${btn("tab:deposits", "Lịch sử nạp", "", "history")}</section></div>`;
}
function depositRow(d) {
  return btn(
    "detail:" + d.id,
    `<span>${d.id}<small>${date(d.at)}</small></span><span>${money(d.amount)}<small>${codeStatus(d)}</small></span>`,
    "record",
  );
}
function depositDetail(d) {
  let r = d.receiver,
    active = ["pending", "review"].includes(d.status),
    qr =
      r &&
      d.status === "pending" &&
      !d.late &&
      d.uid === me.uid &&
      Date.now() < d.expires;
  modal(
    "Chi tiết lệnh nạp",
    `<div class="stack deposit-info"><b>${codeStatus(d)} · ${money(d.amount)}</b>
 ${demo ? "<small class=notice>QR có người nhận thật. Không chuyển tiền trong bản demo.</small>" : ""}
 ${qr ? '<div id="vietqr"><i class="spinner"></i> Đang tải mã QR…</div>' : ""}
 ${r ? `<div>${e(r.bank === "970422" ? "MB" : r.bank)} · ${e(r.owner)} <small>Mã nhận ${e(r.account)}</small></div>` : ""}
 <div class="line">Số tiền ${money(d.amount)} ${copy(d.amount)}</div>
 <div>Nội dung chuyển khoản<div class="line"><b class="code">${e(d.description || d.id)}</b>${copy(d.description || d.id)}</div></div>
 ${qr ? "<small>Kiểm tra tên, số tiền và nội dung sau khi quét. Nếu khác, hãy dừng và liên hệ shop.</small>" : ""}
 <small>Tạo lúc ${date(d.at)} · Hạn ${date(d.expires)}${d.resolved ? "<br>Xử lý lúc " + date(d.resolved) : ""}</small>${e(d.reason ? api.friendly(d.reason) : "")}
 ${active && d.late ? "<p>Lệnh đã hết hạn. Không tiếp tục chuyển tiền.</p>" : ""}
 ${d.status === "pending" && d.uid === me.uid ? btn("review:" + d.id, "Tôi đã chuyển khoản · Yêu cầu kiểm tra", "primary") : ""}${btn("refresh:" + d.id, "Cập nhật trạng thái", "", "refresh-cw")}</div>`,
  );
  if (qr) drawQR(d, kit());
  const heading = dialog.querySelector("h2");
  if (active && !demo) {
    const poll = async () => {
      if (!heading.isConnected || document.hidden || pending) {
        if (heading.isConnected) setTimeout(poll, 6000);
        return;
      }
      try {
        const data = await api.api("state"),
          next = data.deposits.find((x) => x.id === d.id);
        if (!heading.isConnected) return;
        if (next && (next.status !== d.status || next.late !== d.late)) {
          set(data);
          render();
          depositDetail(next);
          return;
        }
      } catch {}
      if (!d.late) setTimeout(poll, 6000);
    };
    setTimeout(poll, 6000);
  }
}
function history() {
  let data = s[tab].filter((x) => x.uid === me.uid);
  return (
    `<h2>Lịch sử của bạn</h2><div class="chips tabs">${Object.entries({
      orders: "Đơn mua",
      deposits: "Lịch sử nạp",
      ledger: "Số dư",
      audit: "Hoạt động",
    })
      .map(([k, t]) => btn("tab:" + k, t, k === tab ? "chosen" : ""))
      .join("")}</div><section class="panel stack">` +
    (data
      .map((x) => {
        if (tab === "deposits") return depositRow(x);
        if (tab === "orders")
          return `<div class="line record"><span>${e(x.name)} · ${money(x.price)}<small>${x.id} · ${date(x.at)} · ${status[x.status]} ${e(x.reason ? api.friendly(x.reason) : "")}</small></span>${x.status === "paid" ? btn("delivery:" + x.id, "Nhận acc", "primary") : ""}</div>`;
        return `<div class="record"><span>${e(labels[x.type || x.op] || x.op)} · ${e(x.ref || x.id)}<small>${date(x.at)} ${e(x.note && !/payos|firebase/i.test(x.note) ? x.note : "")} ${x.result === "error" ? "Không thành công" : ""}</small></span>${tab === "ledger" ? `<span>${money(x.delta)}<small>${money(x.before)} → ${money(x.after)}</small></span>` : ""}</div>`;
      })
      .join("") || empty()) +
    "</section>"
  );
}
function profile(){return hub.profile();}
function accountLinks() {
  return (
    btn("go:wallet", "Nạp tiền & số dư", "", "wallet") +
    btn("notifications","Thông báo","","bell") +
    btn("chat", "Chat hỗ trợ", "", "headphones") +
    btn("go:news", "Tin tức", "", "book-open") +
    btn("fav", "Đã yêu thích", "", "heart") +
    btn("go:orders", "Lịch sử và đơn mua", "", "history") +
    (s.admin || s.editor ? btn("dashboard","Bảng quản trị nhanh","","layout-dashboard")+btn("go:dev", "Quản trị", "", "settings") : "") +
    (demo ? btn("switch", "Đổi tài khoản demo") : btn("logout", "Đăng xuất"))
  );
}

function kit() {
  return {
    s,
    e,
    icon,
    btn,
    input,
    select,
    form,
    modal,
    close,
    money,
    date,
    empty,
    status,
    labels,
    depositRow,
    toast,
    api,
    change,
    render,
    $,
    demo,
  };
}
function render() {
  api.endWidget();
  clearTimeout(paymentTimer);
  const generation=++paymentGeneration;
  [page, selected] = current();
  document.body.classList.toggle("payment-mode",page === "payment" && !!me);
  document.title =
    (routes[page]?.[1] || (page === "item" ? "Chi tiết tài khoản" : "404")) +
    " · Noxeras Shop";
  header();
  document.body.classList.toggle("auth-mode",!me&&["login","register","reset"].includes(page));
  let body;
  if(s.offline && !["home","shop","news","help","sitemap"].includes(page)) body=hero(); else
  if (!me && ["wallet", "profile", "orders", "dev", "payment"].includes(page))
    body = empty(
      "Đăng nhập để tiếp tục. " + btn("login", "Đăng nhập", "primary"),
    );
  else
    switch (page) {
      case "home":
        body = hero() + list() + news(2) + help();
        break;
      case "sitemap":
        body = sitemap(kit());
        break;
      case "news":
        body = news();
        break;
      case "login":
      case "register":
      case "reset":
        mode = page;
        body = me && !demo ? profile() : accountPage(mode, kit(), brand);
        break;
      case "shop":
        body = list();
        break;
      case "item":
        body = details(products().find((p) => p.id === selected));
        break;
      case "wallet":
        body = wallet();
        break;
      case "payment":
        body=paymentPage(s.deposits.find(d=>d.id===selected && d.uid===me.uid),{...kit(),me,copy,date,money,e,btn,icon});
        break;
      case "orders":
        body = history();
        break;
      case "profile":
        body = profile();
        break;
      case "help":
        body = help();
        break;
      case "dev":
        body =
          s.admin || s.editor
            ? adminPage(kit())
            : empty("Bạn không có quyền quản trị.");
        break;
      default:
        body = empty(
          '404 · Không tìm thấy trang. <a href="#home">Trang chủ</a>',
        );
    }
  $("main").innerHTML =
    (s.offline ? "<p role=status>Đang chuẩn bị cửa hàng. Đăng nhập và nạp tiền tạm đóng.</p>" : "") +
    (s.settings.maintenance ? "<p>Shop đang bảo trì.</p>" : "") +
    body +
    (demo ? '<div class="demo">Demo · ' + e(me?.name) + "</div>" : "");
  document
    .querySelectorAll('a[href^="#"]')
    .forEach((a) =>
      a.setAttribute("href", url(a.getAttribute("href").slice(1))),
    );
  for (const image of document.querySelectorAll(".cover img")) {
    if (!image.complete) {const cover=image.closest(".cover");cover.dataset.loading="true";const ready=()=>delete cover.dataset.loading;image.addEventListener("load",ready,{once:true});image.addEventListener("error",ready,{once:true});}
  }
  hub.sync();
  support.update();
  winter().catch(()=>{});
  if (page === "payment" && me && !s.offline) watchPayment(generation,s.deposits.find(d=>d.id===selected && d.uid===me.uid));
  if (["login", "register", "reset"].includes(page) && !s.offline && !demo && !me)
    api.widget(page, (credential) => run(() => authorize({ credential }), $("#identity-button")), err).catch(err);
}
function watchPayment(generation,d) {
  if (!d) return;
  if ($("#vietqr")) drawQR(d,kit());
  if (demo || !d.link || !["pending","review"].includes(d.status)) return;
  let retry=0;
  const tick=async()=>{
    if (generation!==paymentGeneration || page!=="payment" || selected!==d.id) return;
    if (document.hidden || pending) { paymentTimer=setTimeout(tick,2000);return; }
    const label=$("#pay-poll-message");
    if (label) {label.classList.add("checking");label.textContent="Đang kiểm tra thanh toán…";}
    try {
      const data=await api.api("payment-status",{id:d.id});
      if(generation!==paymentGeneration) return;
      const next=data.deposits.find(x=>x.id===d.id && x.uid===me.uid);
      const changed=next && (next.status!==d.status || next.reason!==d.reason || next.late!==d.late || data.me.balance!==me.balance);
      set(data);
      if(changed){render();return;}
      retry=0;
      if(label) {label.classList.remove("checking");label.textContent="Đã kiểm tra lúc "+new Date().toLocaleTimeString("vi-VN")+" · Tự động làm mới";}
    }catch(ex){
      if(generation!==paymentGeneration)return;
      if(ex.expired){err(ex);return;}
      retry++;
      if(label) {label.classList.remove("checking");label.textContent="Đang chờ kết nối, hệ thống sẽ thử lại. Không chuyển thêm tiền.";}
    }
    if(generation===paymentGeneration) paymentTimer=setTimeout(tick, retry ? 12000 : d.late ? 15000 : 4000);
  };
  paymentTimer=setTimeout(tick,1000);
}
let afterLogin = "";
function go(id) {
  close();
  if (id === "home") clear();
  if (url(id) !== location.pathname + location.search || location.hash)
    window.history.pushState({}, "", url(id));
  render();
  window.scrollTo(0, 0);
}
window.onpopstate = () => {
  close();
  render();
};
function clear() {
  filters = {};
  cat = query = "";
  pg = 1;
}
window.onhashchange = () => {
  close();
  if (location.hash === "#home" || !location.hash) clear();
  render();
  window.scrollTo(0, 0);
};
window.onoffline = () => toast("Mất kết nối mạng.");
window.ononline = () => toast("Đã có kết nối.");
function err(ex) {
  if (ex.expired) {
    close();
    location.reload();
    return;
  }
  toast(api.friendly(ex.message || "Không thể thực hiện thao tác."));
}
async function change(op, b = {}) {
  let { result, state } = await api.api(op, { key: crypto.randomUUID(), ...b });
  set(state);
  close();
  render();
  return result;
}
function login(m) {
  if (!["login", "register", "reset"].includes(page))
    afterLogin = ["item","payment"].includes(page) ? page + "/" + selected : page;
  go(m);
}
async function authorize(b) {
  const data = await api.authenticate(mode, b);
  if (data) {
    set(data);
    close();
    go(afterLogin || "home");
    afterLogin = "";
    toast("Đăng nhập thành công.");
  } else {
    close();
    go("login");
    toast("Hãy kiểm tra email để tiếp tục.");
  }
}
async function click(el) {
  let [a, v] = el.dataset.act.split(":"),
    p = s.items.find((x) => x.id === v);
  switch (a) {
    case "edit-profile": return hub.edit();
    case "notifications": return hub.panel();
    case "read-all": return hub.readAll();
    case "dashboard": return hub.panel(true);
    case "reveal": {
      const field=el.closest(".secret-field").querySelector("input");
      const hidden=field.type==="password";
      field.type=hidden?"text":"password";
      el.innerHTML=icon(hidden?"eye-off":"eye");
      el.setAttribute("aria-label",hidden?"Ẩn mật khẩu":"Hiện mật khẩu");
      return;
    }
    case "close":
      return close();
    case "go":
      return go(v);
    case "snow":
      toggleSnow();
      el.title = controlLabel();
      el.setAttribute("aria-label", el.title);
      break;
    case "slide":
      slide = +v;
      $(".hero").outerHTML = hero();
      for (const image of document.querySelectorAll(".cover img")) {
    if (!image.complete) {const cover=image.closest(".cover");cover.dataset.loading="true";const ready=()=>delete cover.dataset.loading;image.addEventListener("load",ready,{once:true});image.addEventListener("error",ready,{once:true});}
  }
  hub.sync();
  support.update();
  winter().catch(()=>{});
      break;
    case "copy":
      await navigator.clipboard.writeText(el.dataset.value);
      toast("Đã sao chép.");
      break;
    case "photo":
      $(".big").src = el.querySelector("img").src;
      break;
    case "cat":
      cat = v;
      pg = 1;
      render();
      break;
    case "page":
      pg = Number(v) + 1;
      render();
      scrollTo(0, 0);
      break;
    case "clear":
      clear();
      render();
      break;
    case "search":
      modal(
        "Tìm tài khoản",
        form(
          "search",
          input("q", "Tên, trái, tộc hoặc mã hàng", query, "autofocus"),
          "Tìm kiếm",
        ),
      );
      break;
    case "filter":
      modal(
        "Bộ lọc",
        form(
          "filter",
          '<div class="pair">' +
            input("min", "Giá từ", filters.min, "type=number min=0") +
            input("max", "Giá đến", filters.max, "type=number min=0") +
            input(
              "level",
              "Level tối thiểu",
              filters.level,
              "type=number min=1",
            ) +
            select(
              "sea",
              "Sea",
              [
                ["", "Tất cả"],
                [1, 1],
                [2, 2],
                [3, 3],
              ],
              filters.sea,
            ) +
            input("fruit", "Trái", filters.fruit) +
            input("race", "Tộc", filters.race) +
            "</div>" +
            select(
              "status",
              "Trạng thái",
              [
                ["", "Tất cả"],
                ["sale", "Đang bán"],
                ["sold", "Đã bán"],
              ],
              filters.status,
            ) +
            select(
              "sort",
              "Sắp xếp",
              [
                ["", "Mới nhất"],
                ["asc", "Giá tăng dần"],
                ["desc", "Giá giảm dần"],
              ],
              filters.sort,
            ) +
            btn("resetFilter", "Xóa bộ lọc"),
          "Áp dụng",
        ),
      );
      break;
    case "resetFilter":
      close();
      clear();
      render();
      break;
    case "like":
      likes = likes.includes(v) ? likes.filter((x) => x !== v) : [...likes, v];
      localStorage.setItem(
        "fav-" + (me?.uid || "guest"),
        JSON.stringify(likes),
      );
      render();
      break;
    case "fav":
      clear();
      filters.fav = true;
      go("shop");
      break;
    case "menu":
      modal(
        e(me.name) + (s.admin ? ' <span class="role role-dev">DEV</span>' : s.editor ? ' <span class="role role-admin">ADMIN</span>' : ""),
        `<div class="stack">${btn("go:profile", "Trang cá nhân", "", "user")}${accountLinks()}</div>`,
      );
      break;
    case "chat":
      close();support.show();break;
    case "switch":
      modal(
        "Chọn tài khoản demo",
        '<div class="stack">' +
          ["Minh Anh", "Gia Huy", "Quản trị"]
            .map((n, i) =>
              btn(
                "actor:sample" + i,
                n,
                me.uid === "sample" + i ? "chosen" : "",
                "user",
              ),
            )
            .join("") +
          "</div>",
      );
      break;
    case "actor":
      set(await api.api("switch", { uid: v }));
      go(v === "sample2" ? "dev" : "wallet");
      break;
    case "login":
    case "register":
    case "reset":
      return login(a);
    case "password":
      modal(
        "Đổi mật khẩu",
        form(
          "password",
          input("old", "Mật khẩu cũ", "", "type=password required") +
            input(
              "password",
              "Mật khẩu mới",
              "",
              "type=password minlength=8 required",
            ),
          "Lưu mật khẩu",
        ),
      );
      break;
    case "logout":
      await api.api("logout");
      location.replace("/noel");
      break;
    case "amount":
      $("[name=amount]").value = v;
      $("#selected-amount").textContent=money(v);
      document.querySelectorAll(".denomination").forEach(n=>{
        n.classList.toggle("selected",n===el);
        n.setAttribute("aria-pressed",String(n===el));
      });
      $('[data-op=deposit] [type=submit]').disabled=!s.settings.ready;
      break;
    case "tab":
      tab = v;
      go("orders");
      break;
    case "review":
      await change("review", { id: v });
      toast("Đã gửi yêu cầu. Ví chỉ được cộng sau khi đối soát.");
      break;
    case "sync":
      if (!demo && me) {
        const eligible=s.deposits.filter(d=>d.uid===me.uid && d.link && ["pending","review"].includes(d.status)).slice(0,3);
        await Promise.allSettled(eligible.map(d=>api.api("payment-status",{id:d.id})));
      }
      set(await api.api("state"));
      render();
      toast("Đã cập nhật ví.");
      break;
    case "refresh":
      set(await api.api("state"));
      render();
    case "detail": {
      const d=s.deposits.find(x=>x.id===v);
      if(d?.uid===me.uid) go("payment/"+d.id);
      else if(d) depositDetail(d);
      break;
    }
    case "checkpay": {
      const data=await api.api("payment-status",{id:v});
      set(data);
      render();
      const d=s.deposits.find(x=>x.id===v);
      toast(d?.status==="approved"?"Thanh toán đã được cộng vào ví.":"Chưa xác nhận thanh toán thành công. Không chuyển thêm tiền.");
      break;
    }
    case "buy":
      if (!me) return login("login");
      modal(
        "Xác nhận mua",
        `<div class="stack"><b>${e(p.name)} · ${money(p.price)}</b><p>Ví hiện có ${money(me.balance)}. ${e(p.warranty)}</p>${me.balance >= p.price ? btn("confirm:" + v, "Xác nhận thanh toán", "primary") : btn("go:wallet", "Nạp thêm tiền", "primary")}</div>`,
      );
      break;
    case "confirm": {
      let r = await change("buy", { id: v, expected: p.price });
      tab = "orders";
      go("orders");
      toast("Đã tạo đơn " + r.id);
      break;
    }
    case "delivery": {
      const r = await change("delivery", { id: v });
      modal(
        "Bàn giao · " + e(v),
        `<div class="stack"><div class="line">${e(r.username)} ${copy(r.username)}</div><div class="row"><input type="password" id="secret" aria-label="Mật khẩu" readonly value="${e(r.password)}">${btn("show", "Hiện")}${copy(r.password)}</div></div>`,
      );
      break;
    }
    case "show": {
      let x = $("#secret");
      x.type = x.type === "text" ? "password" : "text";
      el.textContent = x.type === "text" ? "Ẩn" : "Hiện";
      break;
    }
    default:
      if (s.admin || s.editor) return adminClick(a, v, el, kit());
  }
}
async function submit(f) {
  let op = f.dataset.op,
    b = Object.fromEntries(new FormData(f));
  if (
    ["adjust", "deposit", "refund", "approve", "reject", "import"].includes(op)
  )
    b.key = f.dataset.key ??= crypto.randomUUID();
  switch (op) {
    case "search":
      clear();
      query = b.q.trim().replace(/^#/, "");
      go("shop");
      break;
    case "filter":
      filters = b;
      pg = 1;
      go("shop");
      break;
    case "auth":
      if (!demo) await authorize(b);
      break;
    case "password":
      await api.password(b);
      close();
      location.replace("/noel");
      break;
    case "deposit": {
      let amount = Number(b.amount);
      if (
        !Number.isSafeInteger(amount) ||
        ![20000,50000,100000,200000].includes(amount) ||
        amount > s.settings.max
      )
        throw Error("Số tiền không hợp lệ.");
      if (f.dataset.amount !== String(amount)) {
        b.key = f.dataset.key = crypto.randomUUID();
        f.dataset.amount = String(amount);
      }
      let r = await change(op, { amount, key: b.key });
      go("payment/" + r.id);
      break;
    }
    case "profile":
      await change(op, {name:b.name,photo:f.dataset.photo,removePortrait:f.dataset.remove==="1"});
      toast("Đã lưu hồ sơ.");
      break;
    default:
      if (s.admin || s.editor) await adminSubmit(op, b, f, kit());
  }
}
async function run(fn, el) {
  if (pending) return;
  pending = true;
  el?.setAttribute("aria-busy", "true");
  try {
    await fn();
  } catch (ex) {
    err(ex);
  } finally {
    pending = false;
    el?.removeAttribute("aria-busy");
  }
}
window.addEventListener("storage", (e) => {
  if (e.key === "nx-signed" && !e.newValue) location.reload();
});
window.addEventListener("pagehide", () => {
  if ($("#secret")) close();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && $("#secret")) close();
});
setInterval(() => {
  if (!demo && me && !document.hidden) api.api("ping").catch(() => {});
}, 45000);
document.onclick = (ev) => {
  let link = ev.target.closest("a[href]");
  if (
    link &&
    !ev.metaKey &&
    !ev.ctrlKey &&
    link.origin === location.origin &&
    !link.download
  ) {
    const id = Object.keys(routes).find((k) => url(k) === link.pathname);
    if (id) {
      ev.preventDefault();
      go(
        new URL(link.href).searchParams.get("acc")
          ? "item/" + new URL(link.href).searchParams.get("acc")
          : id === "payment" && new URL(link.href).searchParams.get("lenh")
            ? "payment/" + new URL(link.href).searchParams.get("lenh") : id,
      );
      return;
    }
  }

  let el = ev.target.closest("[data-act]");
  if (el) run(() => click(el), el);
};
document.onsubmit = (ev) => {
  ev.preventDefault();
  run(() => submit(ev.target), ev.submitter);
};
try {
  const [data]=await Promise.all([api.init(),new Promise(ok=>setTimeout(ok,matchMedia("(prefers-reduced-motion: reduce)").matches?0:850))]);
  set(data);
  render();
} catch (ex) {
  $("main").innerHTML = empty(
    'Cửa hàng tạm thời chưa sẵn sàng. Vui lòng chưa chuyển tiền. <a href="/noel">Thử lại</a> · <a href="/">Về trang chính</a>',
  );
  err(ex);
} finally {
  document.body.classList.remove("starting");
  setTimeout(()=>$("#intro")?.remove(),450);
}
