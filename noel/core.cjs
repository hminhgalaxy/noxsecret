class Fault extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function check(value, message = "Dữ liệu không hợp lệ.", status) {
  if (!value) throw new Fault(message, status);
}
const discounts = require("./discounts.cjs")(check);
function quote(s,ctx,b,now=Date.now()){
  const p=s.items.find(x=>x.id===b.id);
  check(p && p.status==="sale" && publicItem(s,p) && s.vault["@"+p.id],"Sản phẩm không còn bán.",409);
  const u=s.users.find(x=>x.uid===ctx.uid);
  check(u && !u.blocked,"Không thể áp dụng mã cho tài khoản này.",403);
  return discounts.quote(s,ctx,p,b.code,now);
}
const str = (x, n = 128, required = false) => {
  if (x == null) x = "";
  check(typeof x === "string" && x.length <= n && (!required || x.trim()));
  return x.trim();
};
const moneyMax = 9999999999999;
function integer(n, min = 0, max = moneyMax) {
  check(
    Number.isSafeInteger(n) && n >= min && n <= max,
    "Kiểm tra số tiền hoặc số nguyên đã nhập.",
  );
  return n;
}
const random = () => crypto.randomUUID().replaceAll("-", "").toUpperCase();
function unique(prefix, used, n = 10) {
  let code;
  do {
    code = prefix + random().slice(0, n);
  } while (used(code));
  return code;
}
function img(x) {
  x = str(x, 1000);
  check(
    !x ||
      /^\/(?:media|img)\/[\w-]+\.(webp|png|jpg)$/.test(x) ||
      /^https:\/\/[a-z\d.-]+\//i.test(x),
    "Ảnh cần dùng liên kết HTTPS.",
  );
  return x;
}
const fields = (b, names, n = 160) =>
  Object.fromEntries(names.split(" ").map((k) => [k, str(b[k], n)]));
function bank(b) {
  let v = fields(b, "bank account owner template", 64);
  if (!Object.values(v).some(Boolean)) return null;
  check(
    /^[a-z0-9]{2,24}$/i.test(v.bank) &&
      /^[a-z0-9]{1,19}$/i.test(v.account) &&
      /^[A-Za-z0-9 ]{2,50}$/.test(v.owner) &&
      /^[\w-]{1,50}$/.test(v.template),
    "Kiểm tra ngân hàng, số tài khoản, tên không dấu và mẫu VietQR.",
  );
  return v;
}
function initial(max = 50000000, receiver = null) {
  return {
    users: [],
    items: [],
    categories: [],
    deposits: [],
    orders: [],
    ledger: [],
    audit: [],
    vault: {},
    done: {},
    settings: { max: integer(max, 2000), receiver },
  };
}
function profile(
  s,
  { uid, email, name, provider, avatar, joined },
  now,
) {
  let u = s.users.find((a) => a.uid === uid);
  if (!u) {
    u = {
      uid,
      name: name || email.split("@")[0],
      joined: joined || now,
      avatar: avatar || "",
      balance: 0,
      code: unique("NX", (v) => s.users.some((a) => a.code === v), 8),
    };
    s.users.push(u);
  }
  u.email = email;
  u.provider = provider;
  return u;
}
function publicItem(s, p) {
  return (
    ["sale", "sold"].includes(p.status) &&
    s.categories.some((c) => c.id === p.cat && !c.hidden)
  );
}
function roster(s) {
  return [{name:"Noxeras DEV",role:"DEV"}, ...s.users.filter(u=>u.editor===true && u.adminEmail===u.email).map(u=>({name:u.name,role:"ADMIN"}))];
}
function view(s, context = {}, now = Date.now()) {
  const { uid, admin = false } = context,
    me = s.users.find((a) => a.uid === uid);
  const { receiver, ...settings } = s.settings;
  let own = (a) => admin || a.uid === uid;
  return {
    me,
    admin,
    editor: !!context.editor,
    staff: roster(s),
    posts: (s.posts || []).filter((p) => admin || context.editor || !p.hidden),
    settings: {
      ...settings,
      ready: !!receiver,
      ...(admin ? { receiver } : {}),
    },
    categories: s.categories.filter(
      (c) => admin || context.editor || !c.hidden,
    ),
    items: s.items.filter((p) => admin || context.editor || publicItem(s, p)),
    deposits: s.deposits
      .filter(own)
      .map((d) => ({ ...d, late: now > d.expires })),
    orders: s.orders.filter(own),
    ledger: s.ledger.filter(own),
    audit: s.audit.filter(own),
    users: admin ? s.users : [],
    ...(admin && context.owner ? {promos:s.promos||[]} : {}),
  };
}
function action(s, ctx, op, b = {}, now = Date.now()) {
  const { uid, admin, seal, open } = ctx,
    user = s.users.find((a) => a.uid === uid);
  check(user, "Vui lòng đăng nhập.", 401);
  const contentOps = [
    "item",
    "category",
    "removeCategory",
    "removeItem",
    "import",
    "content",
    "post",
    "removePost",
  ];
  const dev = () =>
    check(
      admin || (ctx.editor && contentOps.includes(op)),
      "Chỉ quản trị viên được thực hiện thao tác này.",
      403,
    );
  if (
    ![
      "login",
      "profile",
      "savePromo",
      "deposit",
      "review",
      "buy",
      "delivery",
      "logout",
    ].includes(op)
  )
    dev();
  check(
    !s.settings.maintenance ||
      admin ||
      ["login", "logout", "delivery"].includes(op),
    "Shop đang bảo trì.",
    503,
  );
  const key = JSON.stringify([uid, op, b.key]);
  const repeat = [
    "deposit",
    "buy",
    "approve",
    "reject",
    "refund",
    "adjust",
    "import",
  ].includes(op);
  if (repeat) {
    check(/^[\w-]{12,70}$/.test(str(b.key)));
    if (s.done[key]) return s.done[key];
  }
  let id = str(b.id, 128),
    result = {};
  const reason = () => str(b.reason, 500, true);
  function post(u, delta, type, ref, note = "") {
    let before = u.balance,
      after = before + delta;
    check(after >= 0, "Số dư chưa đủ. Hãy nạp thêm tiền.", 409);
    integer(after);
    u.balance = after;
    s.ledger.unshift({
      uid: u.uid,
      before,
      after,
      delta,
      type,
      ref,
      note,
      at: now,
      actor: uid,
    });
  }
  const target = (x) => {
    const t = s.users.find((a) => a.uid === x);
    check(t, "Không thấy tài khoản.");
    return t;
  };
  let d = s.deposits.find((a) => a.id === id),
    o = s.orders.find((a) => a.id === id),
    p = s.items.find((a) => a.id === id);
  function saveItem(x, insert) {
    let code = str(x.id, 32, true);
    check(
      /^[A-Za-z0-9-]+$/.test(code),
      "Mã hàng chỉ gồm chữ, số và dấu gạch ngang.",
    );
    const old = s.items.find((a) => a.id === code);
    check(!insert || !old, "Mã hàng bị trùng.");
    check(old?.status !== "sold", "Hàng đã bán không thể thay đổi.");
    const v = {
      ...fields(x, "race fruit mastery beli fragments gear"),
      ...fields(x, "description warranty", 3000),
      id: code,
      name: str(x.name, 110, true),
      cat: str(x.cat),
      price: integer(x.price, 1),
      level: integer(x.level, 1, 99999),
      sea: integer(x.sea, 1, 3),
      status: str(x.status),
      featured: x.featured === true,
      created: old?.created || now,
    };
    check(
      s.categories.some((c) => c.id === v.cat) &&
        ["sale", "draft", "hidden"].includes(v.status),
      "Kiểm tra danh mục và trạng thái.",
    );
    check(Array.isArray(x.images) && x.images.length <= 10);
    v.images = x.images.map(img).filter(Boolean);
    if (x.username || x.password) {
      check(
        typeof x.password === "string" &&
          x.password.length > 0 &&
          x.password.length <= 256,
        "Thiếu mật khẩu bàn giao.",
      );
      s.vault["@" + code] = seal(
        { username: str(x.username, 128, true), password: x.password },
        code,
      );
    }
    check(
      v.status !== "sale" || s.vault["@" + code],
      "Thiếu thông tin bàn giao.",
    );
    if (old) Object.assign(old, v);
    else s.items.unshift(v);
  }
  switch (op) {
    case "login":
    case "logout":
      break;
    case "promo":
      id=discounts.upsert(s,ctx,b,now);
      break;
    case "savePromo": {
      if(b.code==="")delete user.savedPromo;
      else user.savedPromo=discounts.available(s,uid,b.code,now).code;
      id=uid;
      break;
    }
    case "profile":
      user.name = str(b.name, 60, true);
      if (b.portraitId || b.removePortrait) {
        if(b.portraitId)check(/^[a-f0-9-]{36}$/.test(b.portraitId));
        user.avatar="";
        user.portraitId=b.portraitId||"";
      }
      break;
    case "deposit": {
      let amount = integer(b.amount, 2000, s.settings.max);
      check(s.settings.receiver || ctx.demo, "Shop chưa cấu hình VietQR.", 409);
      id = unique(user.code, (v) => s.deposits.some((a) => a.id === v), 8);
      s.deposits.unshift({
        uid,
        id,
        amount,
        receiver: s.settings.receiver,
        status: "pending",
        at: now,
        expires: now + 1800000,
      });
      break;
    }
    case "review":
      check(d && d.uid === uid && ["pending", "review"].includes(d.status));
      d.status = "review";
      break;
    case "approve":
    case "reject": {
      check(
        d && ["pending", "review"].includes(d.status),
        "Lệnh đã xử lý hoặc không tồn tại.",
        409,
      );
      if (op === "reject") {
        d.reason = reason();
        d.status = "rejected";
      } else {
        const tx = str(b.tx, 80, true).toUpperCase();
        check(/^[A-Z0-9._/-]+$/.test(tx));
        check(
          !s.deposits.some((a) => a.tx === tx),
          "Giao dịch này đã được ghi nhận.",
          409,
        );
        let matched =
          b.amount === d.amount &&
          b.reference === (d.description || d.id) &&
          b.account === d.receiver?.account &&
          b.bank === d.receiver?.bank &&
          b.incoming === true;
        if (
          !matched ||
          (now > d.expires &&
            !(d.status === "review" && b.late === true && str(b.reason, 500)))
        ) {
          d.status = "review";
          d.reason = matched
            ? "Quá hạn, cần xác nhận lại."
            : "Thông tin chuyển khoản chưa khớp.";
          result.review = true;
          break;
        }
        d.status = "approved";
        d.tx = tx;
        d.reason = now > d.expires ? reason() : "";
        post(target(d.uid), d.amount, "deposit", id);
      }
      d.resolved = now;
      d.actor = uid;
      break;
    }
    case "buy": {
      check(
        p && p.status === "sale" && publicItem(s, p) && s.vault["@" + id],
        "Tài khoản không còn bán.",
        409,
      );
      check(!user.blocked, "Quyền mua đang bị khóa.", 403);
      check(b.expected === p.price, "Giá vừa thay đổi. Hãy xem lại.", 409);
      let order = unique("DH", (v) => s.orders.some((a) => a.id === v));
      const offer = b.code != null && b.code!=="" ? discounts.quote(s,ctx,p,b.code,now) : null;
      const total=offer?.total ?? p.price;
      check((!offer && b.total===undefined) ||
        (b.total===total && (!offer || b.revision===offer.revision)),
        "Ưu đãi đã thay đổi. Hãy áp dụng lại mã trước khi mua.",409);
      post(user, -total, "buy", order);
      if(offer){
        s.promos.find(c=>c.code===offer.code).uses++;
        if(user.savedPromo===offer.code)delete user.savedPromo;
      }
      p.status = "sold";
      s.orders.unshift({
        uid,
        id: order,
        item: p.id,
        name: p.name,
        price: total,
        ...(offer ? {originalPrice:p.price,discount:offer.discount,coupon:offer.code} : {}),
        warranty: p.warranty,
        at: now,
        status: "paid",
      });
      id = order;
      break;
    }
    case "delivery":
      check(
        o && (o.uid === uid || admin) && o.status === "paid",
        "Không có quyền xem bàn giao.",
        403,
      );
      result = open(s.vault["@" + o.item], o.item);
      break;
    case "refund":
      check(o && o.status === "paid", "Đơn này không thể hoàn lại.");
      o.reason = reason();
      o.status = "refunded";
      o.refunded = now;
      post(target(o.uid), o.price, "refund", id, o.reason);
      break;
    case "adjust":
      check(b.amount !== 0);
      integer(b.amount, -s.settings.max, s.settings.max);
      post(target(id), b.amount, "adjust", b.key, reason());
      break;
    case "block":
      target(id).blocked = b.blocked === true;
      break;
    case "category": {
      check(/^[a-z0-9-]{1,40}$/.test(id));
      let c = s.categories.find((a) => a.id === id);
      let val = {
        id,
        name: str(b.name, 60, true),
        image: img(b.image),
        description: str(b.description, 800),
        rank: integer(b.rank),
        hidden: b.hidden === true,
      };
      if (c) Object.assign(c, val);
      else s.categories.push(val);
      break;
    }
    case "removeCategory":
      check(
        !s.items.some((a) => a.cat === id),
        "Hãy chuyển hết sản phẩm trước.",
      );
      s.categories = s.categories.filter((c) => c.id !== id);
      break;
    case "item":
      saveItem(b, b.new === true);
      break;
    case "removeItem":
      check(p && p.status !== "sold");
      s.items = s.items.filter((v) => v !== p);
      delete s.vault["@" + id];
      break;
    case "import":
      check(Array.isArray(b.rows) && b.rows.length > 0 && b.rows.length <= 100);
      b.rows.forEach((x, i) => {
        try {
          saveItem(x, true);
        } catch {
          throw new Fault("Kiểm tra lại dòng " + (i + 2) + " trong CSV.");
        }
      });
      break;
    case "role": {
      check(
        ctx.owner && admin && id !== uid && typeof b.grant === "boolean",
        "Chỉ DEV được phân quyền.",
        403,
      );
      const other = target(id);
      check(
        other.email === b.email,
        "Email chưa đồng bộ. Yêu cầu đăng nhập lại.",
      );
      other.editor = b.grant;
      other.adminEmail = b.grant ? other.email : null;
      break;
    }
    case "post": {
      s.posts ??= [];
      const prev = s.posts.find((x) => x.id === id);
      if (!prev) id = unique("P", (x) => s.posts.some((y) => y.id === x));
      const data = {
        id,
        title: str(b.title, 100, true),
        body: str(b.body, 3000, true),
        hidden: b.hidden === true,
        at: now,
      };
      if (prev) Object.assign(prev, data);
      else s.posts.unshift(data);
      break;
    }
    case "removePost":
      s.posts = (s.posts || []).filter((x) => x.id !== id);
      break;
    case "content":
      Object.assign(
        s.settings,
        fields(b, "title subtitle contact guide policy", 3000),
        { logo: img(b.logo), banner: img(b.banner) },
      );
      break;
    case "settings":
      s.settings = {
        ...s.settings,
        maintenance: b.maintenance === true,
        receiver: s.settings.receiver,
        max: integer(b.max, 2000),
      };
      break;
    default:
      throw new Fault("Chức năng không khả dụng.", 404);
  }
  s.audit.unshift({
    uid,
    op,
    id,
    at: now,
    result:
      op === "role"
        ? b.grant
          ? "Cấp Admin"
          : "Thu hồi Admin"
        : result.review
          ? "review"
          : "ok",
  });
  result.id = id;
  if (repeat) s.done[key] = result;
  return result;
}

module.exports = { Fault, check, bank, initial, profile, view, action, roster, quote };

