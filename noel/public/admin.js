let section = "deposits",
  filter = "",
  images = [],
  rows = [],
  busy = false;
const tick = (k, t, v) =>
  `<label><input name="${k}" type="checkbox" ${v ? "checked" : ""}>${t}</label>`;
const row = (name, sub, actions = "") =>
  `<div class="record"><span>${name}<small>${sub}</small></span><div class="row">${actions}</div></div>`;
const hidden = (id, e) => `<input type="hidden" name="id" value="${e(id)}">`;
export function adminPage({
  s,
  btn,
  e,
  form,
  input,
  status,
  labels,
  money,
  date,
  empty,
  depositRow,
  demo,
}) {
  const tabs = {
    deposits: "Lệnh nạp",
    orders: "Đơn mua",
    items: "Kho acc",
    categories: "Danh mục",
    users: "Người dùng",
    posts: "Bài viết",
    content: "Nội dung",
    settings: "Cấu hình",
    audit: "Nhật ký",
  };
  if (!s.admin) {
    for (const id of ["deposits", "orders", "users", "settings", "audit"])
      delete tabs[id];
    if (!Object.hasOwn(tabs, section)) section = "items";
  }
  const amount = s.orders
    .filter((o) => o.status === "paid")
    .reduce((sum, o) => sum + o.price, 0);
  const count = (k) => s.items.filter((x) => x.status === k).length;
  const pending = s.deposits.filter((x) =>
    ["pending", "review"].includes(x.status),
  ).length;
  const name = (id) => e(s.users.find((u) => u.uid === id)?.email || id);
  let out = "",
    tools = "";
  switch (section) {
    case "deposits":
      tools = `<div class="chips">${["", "pending", "review", "approved", "rejected"].map((k) => btn("status:" + k, status[k] || "Tất cả", filter === k ? "chosen" : "")).join("")}</div>`;
      out = s.deposits
        .filter((d) => !filter || d.status === filter)
        .map((d) =>
          row(
            name(d.uid) + " · " + money(d.amount),
            d.id +
              " · " +
              e(d.description) +
              " · " +
              e(d.orderCode) +
              " · " +
              date(d.at) +
              " · " +
              status[d.status] +
              (d.late ? " · Quá hạn" : "") +
              " " +
              e(d.tx) +
              " " +
              e(d.reason),
            btn("detail:" + d.id, "Chi tiết") +
              (["pending", "review"].includes(d.status)
                ? btn("approve:" + d.id, "Đối soát", "primary") +
                  btn("reject:" + d.id, "Từ chối")
                : ""),
          ),
        )
        .join("");
      break;
    case "posts":
      tools = btn("post", "Viết bài", "primary", "plus");
      out = s.posts
        .map((p) =>
          row(
            e(p.title),
            date(p.at) + (p.hidden ? " · Ẩn" : ""),
            btn("post:" + p.id, "Sửa") + btn("removePost:" + p.id, "Xóa"),
          ),
        )
        .join("");
      break;
    case "users":
      tools = demo
        ? "<small>Chế độ xem thử. Việc cấp quyền bằng Gmail chỉ có trên máy chủ.</small>"
        : form(
            "role",
            "<h3>Quản lý Admin</h3><small>Cấp quyền quản lý kho, nội dung và trả lời chat cho thành viên đã xác minh Gmail và từng đăng nhập.</small>" +
              input("email", "Gmail thành viên", "", "type=email required") +
              '<label>Thao tác<select name="role"><option value="give">Cấp quyền Admin</option><option value="remove">Thu hồi quyền Admin</option></select></label>',
            "Xác nhận phân quyền",
          );

      out = s.users
        .map((u, i) =>
          row(
            e(u.name) + " · " + money(u.balance),
            name(u.uid) +
              " · " +
              e(u.uid) +
              " · " +
              u.code +
              "<br>" +
              (u.uid === s.me.uid
                ? "DEV"
                : u.editor
                  ? "Admin · " + e(u.adminEmail)
                  : "Khách") +
              " · " +
              (u.blocked ? "Đã khóa mua" : "Được mua") +
              " · " +
              (u.lastSeen &&
              u.lastSeen > (u.lastLogout || 0) &&
              Date.now() - u.lastSeen < 110000
                ? "Vừa hoạt động"
                : u.lastSeen
                  ? "Truy cập lúc " + date(u.lastSeen)
                  : "Chưa có hoạt động"),
            btn("adjust:" + i, "Điều chỉnh ví") +
              btn("block:" + i, u.blocked ? "Mở mua" : "Khóa mua"),
          ),
        )
        .join("");
      break;
    case "orders":
      out = s.orders
        .map((o) =>
          row(
            e(o.name) + " · " + money(o.price),
            o.id +
              " · " +
              name(o.uid) +
              " · " +
              date(o.at) +
              " · " +
              status[o.status] +
              " " +
              e(o.reason),
            o.status === "paid"
              ? btn("delivery:" + o.id, "Bàn giao") +
                  btn("refund:" + o.id, "Hoàn tiền")
              : "",
          ),
        )
        .join("");
      break;
    case "categories":
      tools = btn("category", "Thêm danh mục", "primary", "plus");
      out = s.categories
        .map((c) =>
          row(
            e(c.name),
            c.id + (c.hidden ? " · Ẩn" : ""),
            btn("category:" + c.id, "Sửa") +
              btn("removeCategory:" + c.id, "Xóa"),
          ),
        )
        .join("");
      break;
    case "items":
      tools = demo
        ? "<small>Kho mẫu chỉ để xem. Dùng bản máy chủ để nhập và quản lý thông tin bàn giao.</small>"
        : `<div class="row">${btn("item", "Thêm acc", "primary", "plus")}${btn("csv", "Nhập CSV")}<a href="/assets/noel/template.csv" download>Tải mẫu CSV</a></div>`;
      out = s.items
        .map((p) =>
          row(
            e(p.name) + " · " + money(p.price),
            p.id + " · " + status[p.status],
            p.status === "sold" || demo
              ? ""
              : btn("item:" + p.id, "Sửa") + btn("removeItem:" + p.id, "Xóa"),
          ),
        )
        .join("");
      break;
    case "audit":
      out = s.audit
        .map((x) =>
          row(
            e(labels[x.op] || x.op) + " · " + e(x.id),
            date(x.at) + " · " + name(x.uid) + " · " + e(x.result),
          ),
        )
        .join("");
      break;
    case "settings":
      out = form(
        "settings",
        "<h3>Vận hành</h3>" +
          tick("maintenance", "Bảo trì", s.settings.maintenance) +
          input(
            "max",
            "Mức nạp tối đa",
            s.settings.max,
            "type=number required min=2000",
          ) +
          "<small>VietQR dùng chung · " +
          e(s.settings.receiver?.owner) +
          " · " +
          e(s.settings.receiver?.account) +
          "</small>",
        "Lưu cấu hình",
      );
      break;
    case "content": {
      const a = { ...s.settings, ...s.settings.receiver };
      const fields = (m) =>
        Object.entries(m)
          .map(([k, t]) => input(k, t, a[k]))
          .join("");
      out = form(
        "content",
        "<h3>Giao diện và hỗ trợ</h3>" +
          fields({
            title: "Tiêu đề",
            subtitle: "Mô tả ngắn",
            banner: "Ảnh banner HTTPS",
            logo: "Logo HTTPS",
            contact: "Liên hệ",
          }) +
          ["guide", "policy"]
            .map(
              (k, i) =>
                `<label>${i ? "Chính sách" : "Hướng dẫn"}<textarea name="${k}">${e(a[k])}</textarea></label>`,
            )
            .join("") +
          "",
        "Lưu cấu hình",
      );
      break;
    }
  }
  return `<div class="line"><h2>Quản trị <span class="role ${s.admin ? "role-dev" : "role-admin"}">${s.admin ? "DEV" : "ADMIN"}</span> ${demo ? "· Demo" : ""}</h2><div class="row">${s.admin?btn("go:promos","Mã giảm giá","","ticket"):""}${btn("dashboard","Bảng nhanh","","layout-dashboard")}${btn("chat","Hộp thư hỗ trợ","primary","headphones")}${btn("refresh", "Cập nhật", "", "refresh-cw")}</div></div>${s.admin ? `<div class="panel row">Doanh thu ${money(amount)} · ${s.orders.length} đơn · ${count("sale")} đang bán · ${count("sold")} đã bán · ${pending} lệnh chờ</div>` : ""}<div class="chips tabs">${Object.entries(
    tabs,
  )
    .map(([k, t]) => btn("section:" + k, t, section === k ? "chosen" : ""))
    .join(
      "",
    )}</div><section class="panel stack">${tools}${out || empty()}</section>`;
}
function draw({ $, btn, e }) {
  $("#gallery").innerHTML = images
    .map((x, i) =>
      row(
        `<img width="65" src="${e(x)}" alt="Ảnh ${i + 1}">`,
        i ? "Ảnh " + (i + 1) : "Ảnh bìa",
        (i ? btn("cover:" + i, "Làm bìa") + btn("up:" + i, "Lên") : "") +
          btn("removePhoto:" + i, "Xóa"),
      ),
    )
    .join("");
}
export async function adminClick(a, v, el, k) {
  const {
    s,
    modal,
    btn,
    input,
    form,
    e,
    render,
    select,
    change,
    money,
    $,
    toast,
    api,
    demo,
  } = k;
  const user = s.users[+v],
    d = s.deposits.find((d) => d.id === v);
  switch (a) {
    case "post": {
      const post = s.posts.find((p) => p.id === v) || {};
      modal(
        "Bài viết",
        form(
          "post",
          hidden(v || "", e) +
            input("title", "Tiêu đề", post.title, "required maxlength=100") +
            '<label>Nội dung<textarea rows=7 name="body" maxlength=3000 required>' +
            e(post.body) +
            "</textarea></label>" +
            tick("hidden", "Ẩn bài", post.hidden),
          "Lưu bài viết",
        ),
      );
      return;
    }
    case "removePost":
      if (confirm("Xóa bài viết này?")) await change("removePost", { id: v });
      return;
    case "reload":
      location.reload();
      return;
    case "section":
      section = v;
      render();
      return;
    case "status":
      filter = v;
      render();
      return;
    case "approve":
      modal(
        "Xác nhận tiền vào",
        form(
          "approve",
          hidden(v, e) +
            `<b>${v} · ${money(d.amount)}</b><small>${e(d.receiver?.bank)} ${e(d.receiver?.account)} · Nhập thông tin từ sao kê ${demo ? "mẫu" : ""}</small>` +
            input(
              "tx",
              "Mã giao dịch ngân hàng",
              demo ? crypto.randomUUID() : "",
              "required",
            ) +
            input(
              "amount",
              "Số tiền nhận",
              demo ? d.amount : "",
              "type=number required",
            ) +
            input("reference", "Nội dung", demo ? v : "", "required") +
            (demo
              ? ""
              : input("bank", "Mã ngân hàng", "", "required") +
                input("account", "Tài khoản nhận", "", "required")) +
            tick("incoming", "Đã kiểm tra tiền vào", false) +
            (d.late
              ? tick("late", "Chấp nhận giao dịch muộn", false) +
                input("reason", "Lý do chấp nhận muộn")
              : ""),
          "Đối chiếu và duyệt",
        ),
      );
      return;
    case "reject":
    case "refund":
    case "adjust":
    case "block":
    case "removeCategory":
    case "removeItem": {
      const u = ["adjust", "block"].includes(a) ? user : null;
      modal(
        "Xác nhận thao tác",
        form(
          a,
          hidden(u?.uid || v, e) +
            `<b>${e(u?.email || v)}</b>` +
            (a === "adjust"
              ? input(
                  "amount",
                  "Số tiền có dấu (+/−)",
                  "",
                  "type=number required",
                )
              : "") +
            (["reject", "refund", "adjust"].includes(a)
              ? input("reason", "Lý do", "", "required")
              : "") +
            (a === "block"
              ? `<input type=hidden name="toggle" value="${!u.blocked}">`
              : ""),
          el.textContent,
        ),
      );
      return;
    }
    case "category": {
      let c = s.categories.find((c) => c.id === v) || {};
      modal(
        "Danh mục",
        form(
          a,
          input(
            "id",
            "Slug",
            v,
            v ? "readonly" : 'required pattern="[a-z0-9\\-]+"',
          ) +
            input("name", "Tên", c.name, "required") +
            input("image", "Ảnh HTTPS", c.image) +
            input("description", "Mô tả", c.description) +
            input("rank", "Thứ tự", c.rank || 0, "type=number min=0") +
            tick("hidden", "Ẩn", c.hidden),
          "Lưu danh mục",
        ),
      );
      return;
    }
    case "item": {
      const p = s.items.find((p) => p.id === v) || {};
      images = [...(p.images || [])];
      modal(
        "Tài khoản game",
        form(
          "item",
          `<div class="pair">${input("id", "Mã hàng", v, v ? "readonly" : "required")}${input("name", "Tiêu đề", p.name, "required")}${select(
            "cat",
            "Danh mục",
            s.categories.map((c) => [c.id, c.name]),
            p.cat,
          )}${select(
            "status",
            "Trạng thái",
            [
              ["draft", "Nháp"],
              ["sale", "Đang bán"],
              ["hidden", "Ẩn"],
            ],
            p.status,
          )}${Object.entries({
            price: "Giá VND",
            level: "Level",
            sea: "Sea (1–3)",
            race: "Tộc",
            fruit: "Trái",
            gear: "Vật phẩm",
            mastery: "Mastery",
            beli: "Beli",
            fragments: "Fragments",
            description: "Mô tả",
            warranty: "Bàn giao và bảo hành",
          })
            .map(([x, t]) =>
              input(
                x,
                t,
                p[x],
                ["price", "level", "sea"].includes(x)
                  ? "type=number min=1 required"
                  : "",
              ),
            )
            .join(
              "",
            )}${tick("featured", "Nổi bật", p.featured)}</div><label>Tải ảnh (tối đa 10 ảnh, mỗi ảnh 4 MB)<input type=file id="upload" multiple accept="image/png,image/jpeg,image/webp"></label><div id="gallery" class="stack"></div><h3>Thông tin bàn giao</h3><small>Để trống cả hai ô khi giữ nguyên thông tin cũ.</small>${input("username", "Tên đăng nhập", "", "autocomplete=off")}${input("password", "Mật khẩu", "", "type=password autocomplete=new-password")}`,
          "Lưu tài khoản",
        ),
        true,
      );
      draw(k);
      $("#upload").onchange = async (ev) => {
        busy = true;
        try {
          for (const f of ev.target.files) {
            if (images.length >= 10 || f.size > 4000000)
              throw Error("Ảnh vượt giới hạn.");
            const r = await api.api("upload", f);
            if (!ev.target.isConnected) return;
            images.push(r.url);
            draw(k);
          }
        } catch (ex) {
          toast(ex.message);
        } finally {
          busy = false;
        }
      };
      return;
    }
    case "removePhoto":
    case "cover":
    case "up": {
      const [x] = images.splice(+v, 1);
      if (a !== "removePhoto") images.splice(a === "up" ? +v - 1 : 0, 0, x);
      draw(k);
      return;
    }
    case "csv": {
      rows = [];
      modal(
        "Nhập kho",
        form(
          "import",
          '<label>Chọn tệp CSV<input type=file id="csv" accept=".csv" required></label><div id="preview"></div>',
          "Xác nhận nhập",
        ),
      );
      $("#csv").onchange = async (ev) => {
        rows = [];
        let file = ev.target.files[0];
        if (!file || file.size > 450000)
          return toast("Cần tệp CSV dưới 450 KB.");
        const parsed = Papa.parse(await file.text(), {
          header: true,
          skipEmptyLines: "greedy",
        });
        if (
          parsed.errors.length ||
          !parsed.data.length ||
          parsed.data.length > 100
        )
          return toast("CSV sai định dạng hoặc vượt 100 dòng.");
        let seen = new Set(s.items.map((p) => p.id)),
          bad = false;
        const data = parsed.data.map((x) => ({
          ...x,
          price: +x.price,
          sea: +x.sea,
          level: +x.level,
          images: (x.images || "").split("|").filter(Boolean),
        }));
        $("#preview").innerHTML = data
          .map((x, i) => {
            let ok =
              /^[a-z0-9-]+$/i.test(x.id || "") &&
              !seen.has(x.id) &&
              s.categories.some((c) => c.id === x.cat) &&
              x.name &&
              [x.price, x.level, x.sea].every(
                (n) => Number.isSafeInteger(n) && n > 0,
              ) &&
              x.sea <= 3 &&
              ["sale", "draft", "hidden"].includes(x.status) &&
              (x.status !== "sale" || (x.username && x.password));
            seen.add(x.id);
            if (!ok) bad = true;
            return row(
              "Dòng " + (i + 2),
              ok
                ? e(x.name) + " · " + money(x.price)
                : "Không hợp lệ hoặc trùng mã",
            );
          })
          .join("");
        if (!bad) rows = data;
      };
      return;
    }
  }
}
export async function adminSubmit(op, b, f, { change, toast }) {
  if (busy) throw Error("Đợi ảnh tải xong.");
  for (let k of ["price", "level", "sea", "amount", "rank", "max"])
    if (k in b) b[k] = Number(b[k]);
  for (let k of ["incoming", "maintenance", "hidden", "late", "featured"])
    b[k] = b[k] === "on";
  if (op === "role") b.grant = b.role === "give";
  if (op === "block") b.blocked = b.toggle === "true";
  if (op === "item") {
    b.images = images;
    b.new = !f.elements.namedItem("id").readOnly;
  }
  if (op === "import") {
    if (!rows.length) throw Error("Kiểm tra lại tệp.");
    b.rows = rows;
  }
  if (
    ["role", "settings", "adjust", "refund", "approve"].includes(op) &&
    !confirm("Bạn đã kiểm tra và muốn lưu thay đổi này?")
  )
    return;
  const result = await change(op, b);
  rows = [];
  toast(result.review ? "Lệnh cần kiểm tra. Chưa cộng tiền." : "Đã cập nhật.");
}

