import {ask} from "./controls.js";
let archivedOnly = false, oldLogs = false;
let section = "deposits",
  filter = "",
  images = [],
  rows = [],
  busy = false;
// Drafts belong to their individual controls. Cancelling the system picker
// must not clear a previously selected file or upload anything.
const drafts = new WeakMap();
function photoField(key, title, src, e) {
  return `<div class="local-photo" data-photo="${key}">
    <img alt="${title}" ${src ? 'src="'+e(src)+'"' : 'hidden'}>
    <div><strong>${title}</strong><small>JPG, PNG, WebP hoặc GIF · tối đa 4 MB</small>
    <div class="row"><button type="button" data-pick>${src?'Đổi ảnh':'Chọn ảnh từ máy'}</button>
    <button type="button" data-clear ${src?'':'hidden'}>Gỡ ảnh</button></div>
    <input hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="${title}">
    <small role="status"></small></div></div>`;
}
function preview(box, src, message) {
  const image = box.querySelector("img");
  image.hidden = !src;
  if (src) image.src = src;
  else image.removeAttribute("src");
  box.querySelector("[data-clear]").hidden = !src;
  box.querySelector("[data-pick]").textContent = src ? "Đổi ảnh" : "Chọn ảnh từ máy";
  box.querySelector("[role=status]").textContent = message;
}
document.addEventListener("click", event => {
  const button = event.target.closest(".local-photo button");
  if (!button) return;
  const box = button.closest(".local-photo");
  if (button.hasAttribute("data-pick")) box.querySelector("input").click();
  else {
    drafts.set(box, {url:""});
    preview(box, "", "Ảnh sẽ được gỡ khi lưu.");
  }
});
document.addEventListener("change", event => {
  const input = event.target, box = input.closest(".local-photo");
  if (!box || !input.files?.length) return;
  const file = input.files[0];
  const status = box.querySelector("[role=status]");
  if (!file.size || file.size > 4000000 || !/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
    input.value = "";
    status.textContent = "Chọn ảnh JPG, PNG, WebP hoặc GIF tối đa 4 MB.";
    return;
  }
  const draft = {};
  drafts.set(box, draft);
  status.textContent = "Đang đọc ảnh…";
  draft.ready = new Promise(resolve => {
    const reader = new FileReader();
    const failed = () => {
      draft.error = "Không đọc được tệp. Chọn lại ảnh từ máy.";
      if (drafts.get(box) === draft) status.textContent = draft.error;
      resolve();
    };
    reader.onload = () => {
      try {
        // Preserve the exact preview bytes, not a short-lived Android file reference.
        const data = reader.result;
        const raw = atob(data.slice(data.indexOf(",")+1));
        if (raw.length !== file.size) return failed();
        const bytes = new Uint8Array(raw.length);
        for (let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
        draft.file = new Blob([bytes],{type:file.type});
        if (drafts.get(box) === draft) preview(box,data,file.name); box.dispatchEvent(new Event("draftchange",{bubbles:true}));
        resolve();
      } catch { failed(); }
    };
    reader.onerror = reader.onabort = failed;
    reader.readAsDataURL(file);
  });
  input.value = "";
});
async function savePhotos(form, body, api) {
  const fields = [...form.querySelectorAll(".local-photo")];
  const toggles = fields.flatMap(box => [...box.querySelectorAll("button,input")]);
  toggles.forEach(el => el.disabled = true);
  try {
    for (const box of fields) {
      const draft = drafts.get(box);
      if (!draft) continue;
      await draft.ready;
      if (!form.isConnected) return false;
      if (draft.error) throw Error(draft.error);
      if (draft.file && !draft.url) {
        const status = box.querySelector("[role=status]");
        status.textContent = "Đang tải ảnh…";
        try {
          draft.url = (await api.api("upload",draft.file)).url;
          status.textContent = "Ảnh đã tải lên.";
        } catch (error) {
          status.textContent = error.message;
          throw error;
        }
      }
      if (!form.isConnected) return false;
      body[box.dataset.photo] = draft.url;
    }
    return true;
  } finally {
    toggles.forEach(el => el.disabled = false);
  }
}
const tick = (k, t, v) =>
  `<label><input name="${k}" type="checkbox" ${v ? "checked" : ""}>${t}</label>`;
const row = (name, sub, actions = "") =>
  `<div class="record"><span>${name}<small>${sub}</small></span><div class="row">${actions}</div></div>`;
const hidden = (id, e) => `<input type="hidden" name="id" value="${e(id)}">`;
function rolePanel(form,input) {
  return form("role",
    "<small>Thành viên cần đăng nhập shop và xác minh email. Admin quản lý hàng, nội dung và chat, không quản lý tiền.</small>" +
    input("email","Gmail, mã NX hoặc UID", "", "required autocomplete=off autocapitalize=none spellcheck=false") +
    '<label>Thao tác<select name="role"><option value="give">Cấp quyền Admin</option><option value="remove">Thu hồi quyền Admin</option></select></label>',
    "Xác nhận phân quyền");
}
const canArchive = d => ["approved","rejected"].includes(d.status) || (d.status==="pending" && d.late);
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
    items: "Sản phẩm",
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
    case "deposits": {
      const removed = new Set(s.archive?.deposits || []);
      tools = `<div class="chips">${["", "pending", "review", "approved", "rejected"].map((k) => btn("status:" + k, status[k] || "Tất cả", filter === k ? "chosen" : "")).join("")}</div>`;
      tools += btn("depositBin",archivedOnly?"Quay lại danh sách":"Đã xóa ("+removed.size+")");
      out = s.deposits
        .filter(d => (removed.has(d.id) && canArchive(d)) === archivedOnly)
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
            (canArchive(d) ? btn("archiveDeposit:"+d.id,archivedOnly?"Khôi phục":"Xóa") : ""),
          ),
        )
        .join("");
      break;
    }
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
      tools = rolePanel(form,input);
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
            (u.uid===s.me.uid ? "" : btn("memberRole:"+i,u.editor?"Thu hồi Admin":"Cấp Admin","","shield-check")) +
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
        : `<div class="row">${btn("item", "Thêm acc", "primary", "plus")}${btn("goods","Thêm vật phẩm")}${btn("csv", "Nhập CSV")}<a href="/assets/noel/template.csv" download>Tải mẫu CSV</a></div>`;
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
      tools = '<div class="row">'+btn("archiveAudit",oldLogs?"Khôi phục nhật ký":"Xóa nhật ký")+
        (s.archive?.auditBefore?btn("auditBin",oldLogs?"Quay lại":"Xem đã xóa"):"")+'</div>';
      out = s.audit
        .filter(x => (x.at <= (s.archive?.auditBefore || 0)) === oldLogs)
        .map((x) =>
          row(
            e(x.op==="archive"?"Quản lý lịch sử":labels[x.op] || x.op) + " · " + e(x.id),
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
            contact: "Liên hệ",
          }) +
          photoField("banner","Ảnh bìa trang chủ",a.banner,e) +
          photoField("logo","Logo",a.logo,e) +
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
  return `<div class="line"><h2>Quản trị <span class="role ${s.admin ? "role-dev" : "role-admin"}">${s.admin ? "DEV" : "ADMIN"}</span> ${demo ? "· Demo" : ""}</h2><div class="row">${s.admin?btn("studio","Giao diện & nhạc","","volume-2")+btn("publish","Thông báo","","bell")+btn("go:promos","Mã giảm giá","","ticket"):""}${btn("dashboard","Bảng nhanh","","layout-dashboard")}${btn("chat","Hộp thư hỗ trợ","primary","headphones")}${btn("refresh", "Cập nhật", "", "refresh-cw")}</div></div>${s.admin ? `<div class="panel row">Doanh thu ${money(amount)} · ${s.orders.length} đơn · ${count("sale")} đang bán · ${count("sold")} đã bán · ${pending} lệnh chờ</div>` : ""}<div class="chips tabs">${Object.entries(
    tabs,
  )
    .map(([k, t]) => btn("section:" + k, t, section === k ? "chosen" : ""))
    .join(
      "",
    )}</div><section class="panel stack">${tools}${out || empty()}</section>`;
}
function draw({ $, btn, e }) {
  queueMicrotask(()=>document.querySelector("#gallery")?.dispatchEvent(new Event("draftchange",{bubbles:true})));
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
    case "manageRoles":
      if(s.admin) modal("Phân quyền Admin",rolePanel(form,input));
      return;
    case "memberRole":
      if(s.admin && user && user.uid!==s.me.uid && await ask((user.editor?"Thu hồi quyền Admin của ":"Cấp quyền Admin cho ")+user.email+" · "+user.code+"?")){
        await change("role",{email:user.uid,grant:!user.editor});
        toast("Đã cập nhật quyền.");
      }
      return;
    case "depositBin":
      archivedOnly=!archivedOnly; filter="";render();return;
    case "auditBin":
      oldLogs=!oldLogs;render();return;
    case "archiveAudit":
      if(await ask(oldLogs?"Khôi phục toàn bộ nhật ký?":"Đưa nhật ký hiện tại vào Đã xóa? Bạn có thể khôi phục.")){
        const restore=oldLogs;
        oldLogs=false;
        await change("archive",{scope:"audit",restore});
        toast(restore?"Đã khôi phục nhật ký.":"Đã dọn nhật ký.");
      }
      return;
    case "archiveDeposit":
      if(d && await ask(archivedOnly?"Khôi phục lệnh "+v+"?":"Xóa lệnh "+v+" khỏi danh sách quản trị? Số dư và lịch sử khách hàng không đổi.")){
        await change("archive",{scope:"deposit",id:v,restore:archivedOnly});
        toast(archivedOnly?"Đã khôi phục lệnh.":"Đã chuyển vào Đã xóa.");
      }
      return;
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
      if (await ask("Xóa bài viết này?")) await change("removePost", { id: v });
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
            "Mã danh mục (chữ thường, số, dấu -)",
            v,
            v ? "readonly" : 'required maxlength=40 autocapitalize=none spellcheck=false pattern="[a-z0-9\\-]+"',
          ) +
            input("name", "Tên", c.name, "required maxlength=60") +
            photoField("image", "Ảnh danh mục", c.image, e) +
            `<label>Mô tả<textarea name="description" rows="3" maxlength="800">${e(c.description || "")}</textarea></label>` +
            input("rank", "Thứ tự", c.rank || 0, "type=number min=0") +
            tick("hidden", "Ẩn", c.hidden),
          "Lưu danh mục",
        ),
      );
      return;
    }
    case "goods":
    case "item": {
      const p = s.items.find((p) => p.id === v) || {};
      const digital=a==="goods"||!!p.digital;
      if(!s.categories.length){toast("Tạo danh mục trước khi đăng sản phẩm.");return;}
      images = [...(p.images || [])];
      modal(
        digital?"Vật phẩm số":"Tài khoản game",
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
          )}${Object.entries(digital?{price:"Giá VND",description:"Mô tả",warranty:"Hướng dẫn sử dụng"}:{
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
            )}${tick("featured", "Nổi bật", p.featured)}</div><label>Tải ảnh (tối đa 10 ảnh, mỗi ảnh 4 MB)<input type=file id="upload" multiple accept="image/png,image/jpeg,image/webp,image/gif"></label><div id="gallery" class="stack"></div><h3>Thông tin bàn giao</h3>${digital?'<input type=hidden name=digital value=yes><label>Nội dung riêng cho người mua<textarea name=payload maxlength=16000 placeholder="Để trống nếu giữ nội dung cũ"></textarea></label>':`<small>Để trống cả hai ô khi giữ nguyên thông tin cũ.</small>${input("username", "Tên đăng nhập", "", "autocomplete=off")}${input("password", "Mật khẩu", "", "type=password autocomplete=new-password")}`}`,
          digital?"Lưu vật phẩm":"Lưu tài khoản",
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
          '<label>Chọn tệp CSV<input type=file id="csv" accept=".csv" required></label><small>Thêm ảnh từ máy khi sửa sản phẩm sau khi nhập.</small><div id="preview"></div>',
          "Xác nhận nhập",
        ),
      );
      $("#csv").onchange = async (ev) => {
        let file = ev.target.files[0];
        if(!file)return;
        rows = [];
        if (file.size > 450000)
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
        if (parsed.data.some(x => x.images?.trim())) return toast("Để trống cột ảnh và thêm ảnh từ máy sau khi nhập.");
        let seen = new Set(s.items.map((p) => p.id)),
          bad = false;
        const data = parsed.data.map((x) => ({
          ...x,
          price: +x.price,
          sea: +x.sea,
          level: +x.level,
          images: [],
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
export async function adminSubmit(op, b, f, { change, toast, api, s, set, close, render }) {
  if (busy) throw Error("Đợi ảnh tải xong.");
  for (let k of ["price", "level", "sea", "amount", "rank", "max"])
    if (k in b) b[k] = Number(b[k]);
  for (let k of ["incoming", "maintenance", "hidden", "late", "featured"])
    b[k] = b[k] === "on";
  if (op === "role") {
    b.grant = b.role === "give";
    if(!await ask((b.grant?"Cấp quyền Admin cho ":"Thu hồi quyền Admin của ")+b.email.trim()+"?"))return;
  }
  if (op === "block") b.blocked = b.toggle === "true";
  if (op === "item") {
    b.digital=b.digital==="yes";b.images = images;
    b.new = !f.elements.namedItem("id").readOnly;
  }
  if (op === "import") {
    if (!rows.length) throw Error("Kiểm tra lại tệp.");
    b.rows = rows;
  }
  if (
    ["settings", "adjust", "refund", "approve"].includes(op) &&
    !(await ask("Bạn đã kiểm tra và muốn lưu thay đổi này?"))
  )
    return;
  if (op === "category") {
    b.new = !f.elements.namedItem("id").readOnly;
    b.name=b.name.trim();
    if (!b.name || !/^[a-z0-9-]{1,40}$/.test(b.id)) throw Error("Kiểm tra tên và mã danh mục.");
    if (b.new && s.categories.some(c=>c.id===b.id)) throw Error("Mã danh mục đã tồn tại. Hãy sửa danh mục cũ hoặc chọn mã khác.");
  }
  if (["category","content"].includes(op)) {
    const submit = f.querySelector("button.primary");
    const text = submit.textContent;
    try {
      submit.textContent = "Đang chuẩn bị…";
      if (!await savePhotos(f,b,api) || !f.isConnected) return;
      submit.textContent = "Đang lưu…";
      await change(op,b);
    } catch (error) {
      if (op!=="category" || !error.uncertain || !f.isConnected) throw error;
      submit.textContent = "Đang kiểm tra…";
      const state = await api.api("state").catch(()=>null);
      const c = state?.categories?.find(x=>x.id===b.id);
      if (!f.isConnected || !c || c.name!==b.name || c.rank!==b.rank || c.hidden!==b.hidden ||
        (c.description||"")!==b.description.trim() || (b.image!==undefined && c.image!==b.image)) throw error;
      set(state); close(); render();
    } finally { submit.textContent = text; }
    toast(op==="category"?"Đã lưu danh mục.":"Đã lưu cấu hình.");
    return;
  }
  const result = await change(op, b);
  rows = [];
  toast(result.review ? "Lệnh cần kiểm tra. Chưa cộng tiền." : "Đã cập nhật.");
}


export function adminPlace(value) {
  if (value && ["categories","users","items","posts","content","settings","orders","deposits","audit"].includes(value.section)) {
    section=value.section;
    filter=["pending","approved","review","rejected"].includes(value.filter)?value.filter:"";
  }
  return {section,filter};
}
export function inventoryDraft(form) {
  const files={};
  for(const box of form.querySelectorAll(".local-photo")){
    const d=drafts.get(box);
    if(d && (d.file || d.url!==undefined)) files[box.dataset.photo]={file:d.file,url:d.url};
  }
  return {files,images:form.dataset.op==="item"?[...images]:[]};
}
export function restoreInventory(form, draft, kit) {
  if(form.dataset.op==="item" && Array.isArray(draft.images)){
    images=draft.images.filter(x=>typeof x==="string" && (/^\/media\/[a-f0-9-]{36}\.webp$/.test(x)||images.includes(x))).slice(0,10);
    draw(kit);
  }
  for(const box of form.querySelectorAll(".local-photo")){
    const d=draft.files?.[box.dataset.photo];
    if(!d)continue;
    if(!d.file && d.url===""){ drafts.set(box,d);preview(box,"","Ảnh sẽ được gỡ khi lưu.");continue; }
    if(!(d.file instanceof Blob))continue;
    drafts.set(box,d);
    const reader=new FileReader();
    reader.onload=()=>{if(drafts.get(box)===d)preview(box,reader.result,"Ảnh trong bản nháp");};
    reader.readAsDataURL(d.file);
  }
}
