const codeField =
  'autocomplete=off autocapitalize=characters spellcheck=false minlength=3 maxlength=32 pattern="[A-Za-z0-9_\\-]{3,32}" required placeholder="Nhập mã giảm giá"';
const normalize = (value) => value.trim().toUpperCase();
const endLabel = ts => new Date(ts).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",dateStyle:"short",timeStyle:"short"});
const networkNote = "<small>Mỗi tài khoản dùng một lần. Một số mã giới hạn lượt theo IP. Shop dùng dấu băm riêng cho từng mã để kiểm tra mạng dùng chung.</small>";
export function settingsPage({ s, e, btn, input, icon }, snowOn) {
  const u = s.me,
    saved = u?.savedPromo;
  const switcher = (act, label, i, checked) =>
    btn(
      act,
      "<span>" + label + '</span><b class="toggle-track"></b>',
      "toggle-item",
      i,
    ).replace(
      'type="button"',
      'type="button" role="switch" aria-checked="' + checked + '"',
    );
  return `<div class="prefs"><h2>${icon("settings-2")} Cài đặt</h2>
  <section class="panel stack"><h3>${icon("ticket")} Mã giảm giá</h3>
  ${
    u
      ? `<form data-op="savePromo" class="promo-form">${input("code", "Mã dùng cho lần mua tiếp theo", saved || "", codeField)}<button class="primary">Áp dụng</button></form>
  ${saved ? `<div class="coupon-saved"><span>${icon("check")} Đã lưu <b>${e(saved)}</b></span>${btn("forget-promo", "Gỡ mã")}</div>` : ""}
  ${networkNote}`
      : `<p>Đăng nhập để lưu ưu đãi cho lần mua sau.</p>${btn("login", "Đăng nhập", "primary", "user")}`
  }
  ${s.admin ? btn("go:promos", "Quản lý mã giảm giá", "", "badge-percent") : ""}</section>
  <section class="panel prefs-switches">${switcher("snow", "Tuyết và chuyển động", "snowflake", snowOn)}${switcher("notice-toggle", "Hiện số thông báo chưa đọc", "bell", localStorage.getItem("nx:notices") !== "off")}</section>
  <section class="panel prefs-links">${u?btn("connections","Liên kết và quyền riêng tư","","user"):""}${u ? btn("edit-profile", "Chỉnh sửa hồ sơ", "", "user") + (u.provider?.includes("password") ? btn("password", "Đổi mật khẩu", "", "lock-keyhole") : "") : ""}${btn("go:notifications", "Trung tâm thông báo", "", "bell")}${btn("go:help", "Hướng dẫn và hỗ trợ", "", "circle-help")}</section></div>`;
}
export function promotionList({ s, e, btn, icon, money, copy }) {
  if (!s.admin) return "<p>Chỉ DEV được quản lý mã.</p>";
  const cards = (s.promos || [])
    .map((c) => {
      const status = !c.enabled
        ? "Đã tắt"
        : c.expires && Date.now() >= c.expires
          ? "Hết hạn"
          : c.uses >= c.limit
            ? "Hết lượt"
            : "Đang áp dụng";
      const amount = c.kind === "percent" ? c.value + "%" : money(c.value);
      return `<article class="panel stack promo-card"><div class="line"><div class="row"><b>${e(c.code)}</b>${copy(c.code)}</div><small>${status}</small></div>
      <h3>Giảm ${amount}</h3><div class="line"><small>${c.minimum ? "Đơn từ " + money(c.minimum) : "Mọi đơn hàng"}</small><small>${c.uses}/${c.limit} lượt</small></div>
      <small>${c.expires ? "Hết hạn lúc " + endLabel(c.expires) + " (VN)" : "Mã cũ chưa đặt hạn"}</small>
      <small>1 lần/tài khoản · ${c.ipLimit?c.ipLimit+" lượt/IP":"Không giới hạn IP"}</small>
      <div class="row">${btn("promo-edit:" + c.code, "Sửa", "", "pencil")}${btn("promo-toggle:" + c.code, c.enabled ? "Tạm dừng" : "Bật lại")}</div></article>`;
    })
    .join("");
  return `<div class="line"><h2>${icon("badge-percent")} Mã giảm giá</h2>${btn("promo-edit", "Tạo mã", "primary", "plus")}</div>
    ${cards ? '<div class="promo-grid">' + cards + "</div>" : '<section class="panel empty">Chưa có mã giảm giá.</section>'}`;
}
export function editPromotion({ s, e, modal, form, input, select }, code) {
  if (!s.admin) return;
  const c = code
    ? s.promos.find((p) => p.code === code)
    : {
        kind: "vnd",
        value: 10000,
        limit: 100,
        minimum: 0,
        enabled: true,
        revision: 0,
      };
  if (!c) return;
  const num = 'type="number" step="1" inputmode="numeric" required ';
  modal(
    code ? "Sửa mã giảm giá" : "Tạo mã giảm giá",
    form(
      "promo",
      '<input type="hidden" name="revision" value="' +
        c.revision +
        '">' +
        input(
          "code",
          "Mã ưu đãi",
          c.code,
          codeField + (code ? " readonly" : ""),
        ) +
        '<div class="pair">' +
        select(
          "kind",
          "Cách giảm",
          [
            ["vnd", "Số tiền (đ)"],
            ["percent", "Tỷ lệ (%)"],
          ],
          c.kind,
        ) +
        input("value", "Mức giảm", c.value, num + "min=1") +
        "</div>" +
        input(
          "minimum",
          "Giá trị đơn tối thiểu (đ)",
          c.minimum,
          num + "min=0",
        ) +
        input(
          "limit",
          "Tổng lượt sử dụng",
          c.limit,
          num + "min=" + Math.max(1, c.uses || 0) + " max=1000000",
        ) +
        input("ipLimit","Tối đa mỗi IP (0 = tắt)",code ? c.ipLimit || 0 : 2,num+"min=0 max=100") +
        "<small>Mỗi tài khoản chỉ dùng 1 lần, kể cả khi hoàn đơn. Người cùng Wi-Fi có thể chung IP.</small>" +
        (c.expires ? '<input type="hidden" name="previousEnd" value="'+c.expires+'"><small>Hạn hiện tại: '+endLabel(c.expires)+' (VN). Để trống cả hai ô để giữ nguyên.</small>' : "") +
        input("days","Số ngày kể từ lúc lưu",code?"":7,'type=number inputmode=numeric step=1 min=1 max=365') +
        input("end","Hoặc dùng đến hết ngày (giờ Việt Nam)","","type=date") +
        "<small>Chọn một trong hai cách đặt hạn, tối đa 365 ngày.</small>" +
        '<label><input type="checkbox" name="enabled" ' +
        (c.enabled ? "checked" : "") +
        ">Bật mã</label>",
      "Lưu mã",
    ),
  );
  const formEl = document.querySelector('dialog form[data-op="promo"]');
  if (formEl) {
    const {days,end} = formEl.elements;
    end.onchange = () => { if (end.value) days.value = ""; };
    days.oninput = () => {
      if (days.value && end.value) {
        end.value = "";
        end.dispatchEvent(new Event("change",{bubbles:true}));
      }
    };
  }
}
export function promotionData(b) {
  if (b.days && b.end) throw Error("Chỉ nhập số ngày hoặc chọn ngày kết thúc.");
  if (!b.days && !b.end && !b.previousEnd && (!Number(b.revision)||b.enabled)) throw Error("Hãy đặt hạn sử dụng.");
  return {
    code: normalize(b.code),
    kind: b.kind,
    value: Number(b.value),
    minimum: Number(b.minimum),
    limit: Number(b.limit),
    enabled: b.enabled === "on",
    ipLimit: Number(b.ipLimit),
    days: b.days ? Number(b.days) : undefined,
    expires: b.end ? Date.parse(b.end + "T23:59:59.999+07:00") : Number(b.previousEnd || 0),
    revision: Number(b.revision),
  };
}
const checkouts = new WeakMap();
function showPrice(host) {
  const { product, offer, kit: k, busy } = checkouts.get(host);
  const field = host.querySelector("input[name=code]");
  const total = offer?.total ?? product.price;
  const mismatch = normalize(field.value) !== (offer?.code || "");
  const enough = total <= k.s.me.balance;
  const dest = host.querySelector(".totals");
  dest.innerHTML = `<div class="line"><small>Giá gốc</small><b>${k.money(product.price)}</b></div>
    ${offer ? `<div class="line savings"><span>${k.e(offer.code)}</span><b>−${k.money(offer.discount)}</b></div>` : ""}
    <div class="line final-price"><span>Cần thanh toán</span><strong>${k.money(total)}</strong></div>
    <small>Số dư ví: ${k.money(k.s.me.balance)}${enough ? "" : " · Thiếu " + k.money(total - k.s.me.balance)}</small>`;
  const actions = host.querySelector(".checkout-actions");
  actions.innerHTML = enough
    ? k.btn(
        "confirm:" + product.id,
        "Xác nhận thanh toán",
        "primary",
        "shopping-bag",
      )
    : k.btn("go:wallet", "Nạp thêm tiền", "primary", "wallet");
  actions.querySelector("button").disabled = !!busy || (enough && mismatch);
  field.disabled = !!busy;
  host.querySelector(".clear-coupon").hidden = !field.value;
  host.querySelector(".clear-coupon").disabled = !!busy;
  host.querySelector("form button[type=submit]").disabled = !!busy;
}
export async function startPurchase(k, product) {
  if (!product || product.status !== "sale")
    throw Error("Sản phẩm đã ngừng bán.");
  k.modal(
    "Xác nhận mua",
    `<div id="checkout" class="stack"><b>${k.e(product.name)}</b>
    ${product.warranty ? "<small>" + k.e(product.warranty) + "</small>" : ""}
    ${product.digital?'<label class="private-request">Yêu cầu cho đơn này (không bắt buộc)<textarea rows="3" maxlength="1800" autocomplete="off" spellcheck="false" placeholder="Ví dụ: tên nhân vật, máy chủ hoặc yêu cầu riêng"></textarea><small>Chỉ bạn và người đăng xem được. Không nhập mật khẩu, mã OTP hay thông tin thẻ.</small></label>':""}
    <form data-op="applyPromo" class="promo-form">${k.input("code", "Mã giảm giá", k.s.me.savedPromo || "", codeField)}<button type="submit">Áp dụng</button></form>
    ${networkNote}
    <div class="coupon-status"><small role="status"></small>${k.btn("clear-coupon", "Gỡ mã", "clear-coupon")}</div>
    <div class="stack totals"></div><div class="checkout-actions"></div></div>`,
  );
  const host = k.$("#checkout");
  const state = { kit: k, product, offer: null, key: crypto.randomUUID() };
  checkouts.set(host, state);
  const field = host.querySelector("input[name=code]");
  field.oninput = () => {
    state.offer = null;
    state.key = crypto.randomUUID();
    host.querySelector("[role=status]").textContent = field.value
      ? "Bấm Áp dụng để xem giá mới."
      : "";
    showPrice(host);
  };
  showPrice(host);
  if (field.value) await applyPromo(host);
}
export async function applyPromo(host) {
  const state = checkouts.get(host);
  if (!state || state.busy) return;
  const { kit: k, product } = state;
  const field = host.querySelector("input[name=code]"),
    note = host.querySelector("[role=status]");
  const code = normalize(field.value);
  state.busy = true;
  state.offer = null;
  note.innerHTML = '<i class="spinner"></i> Đang kiểm tra mã…';
  showPrice(host);
  try {
    const result = await k.api.api("quote", { id: product.id, code });
    if (!host.isConnected) return;
    if (result.price !== product.price)
      throw Error("Giá vừa thay đổi. Hãy tải lại sản phẩm.");
    state.offer = result;
    field.value = result.code;
    state.key = crypto.randomUUID();
    note.textContent = "Đã giảm " + k.money(result.discount) + ".";
  } catch (err) {
    if (err.expired) throw err;
    note.textContent = err.message || "Không thể áp dụng mã.";
  } finally {
    state.busy = false;
    if (host.isConnected) showPrice(host);
  }
}
export function confirmData(host, id) {
  const data = checkouts.get(host);
  if (!data || data.busy || data.product.id !== id)
    throw Error("Hãy mở lại đơn hàng.");
  const { offer, product, key } = data;
  if (
    normalize(host.querySelector("input[name=code]").value) !==
    (offer?.code || "")
  )
    throw Error("Hãy áp dụng hoặc gỡ mã giảm giá.");
  return {
    id,
    ...(product.digital?{note:host.querySelector(".private-request textarea").value.trim()}:{}),
    expected: product.price,
    total: offer?.total ?? product.price,
    code: offer?.code || "",
    revision: offer?.revision,
    key,
  };
}
