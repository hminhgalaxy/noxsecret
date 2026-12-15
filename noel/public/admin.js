import {adjust} from "./adjust.js";
import {ask,enhance} from "./controls.js";
let binOrders=false,categoryFilter="";
const parentOf=(s,id)=>s.categories.find(t=>t.links?.includes(id));
function pathRoot(s,c){
  const seen=new Set();
  while(parentOf(s,c.id)&&!seen.has(c.id)){seen.add(c.id);c=parentOf(s,c.id)}
  return c.id;
}
function pathName(s,c){
  const labels=[c.name],seen=new Set([c.id]);
  for(let p=parentOf(s,c.id);p&&!seen.has(p.id);p=parentOf(s,p.id)){
    labels.unshift(p.name);seen.add(p.id);
  }
  return labels.join(" › ");
}
function moveDialog(k,p){
  const {s,modal,e,btn}=k;
  const entries=s.categories.flatMap(c=>{
    const path=pathName(s,c);
    return ["",...(c.groups||[])].map((group,index)=>({
      cat:c.id,group,
      label:path+(group?" › "+group:c.groups?.length||c.links?.length?" › Mục khác":""),
      picture:group?c.groupImages?.[index-1]:c.image,
      current:p.cat===c.id&&(p.group||"")===group,hidden:c.hidden
    }));
  });
  const current=entries.find(x=>x.current);
  const choices=entries.filter(x=>!x.current);
  const summary='<div class="move-source"><b>'+e(p.name)+'</b><small>Hiện tại: '+e(current?.label||p.cat)+'</small></div>';
  if(!choices.length){
    modal("Di chuyển sản phẩm",summary+'<p>Chưa có nơi khác để chuyển. Hãy tạo thêm mảng trước.</p>'+btn("branchForm:"+p.cat,"Thêm mảng","primary","plus"));
    return;
  }
  const list=choices.map((t,i)=>'<button type="button" data-place="'+i+'" aria-pressed="false">'+
    (t.picture?'<img src="'+e(t.picture)+'" alt="" loading="lazy">':k.icon("layers"))+
    '<span>'+e(t.label)+(t.hidden?' · Ẩn':'')+'</span>'+k.icon("check")+'</button>').join("");
  modal("Di chuyển sản phẩm",'<div class="stack move-picker">'+summary+
    (choices.length>5?'<input type="search" placeholder="Tìm danh mục hoặc mảng" aria-label="Tìm nơi chuyển đến">':"")+
    '<strong>Chọn nơi chuyển đến</strong><div class="move-list">'+list+'</div><small role="status"></small>'+
    '<button type="button" class="primary" disabled>Xác nhận di chuyển</button></div>');
  const box=k.$(".move-picker"),submit=box.querySelector(".primary"),status=box.querySelector("[role=status]");
  const buttons=[...box.querySelectorAll("[data-place]")],search=box.querySelector("input");
  let chosen,busy=false;
  function pick(button){
    if(busy)return;
    chosen=button?choices[+button.dataset.place]:null;
    for(const node of buttons)node.setAttribute("aria-pressed",String(node===button));
    submit.disabled=!chosen;
    status.textContent=chosen?"Chuyển đến: "+chosen.label:"";
  }
  for(const node of buttons)node.onclick=()=>pick(node);
  if(search)search.oninput=()=>{
    if(busy)return;
    pick(null);
    for(const node of buttons)node.hidden=!node.textContent.toLowerCase().includes(search.value.trim().toLowerCase());
    if(buttons.every(n=>n.hidden))status.textContent="Không có mảng phù hợp.";
  };
  submit.onclick=async()=>{
    if(!chosen||busy)return;
    busy=true;submit.disabled=true;submit.setAttribute("aria-busy","true");
    status.textContent="Đang chuyển…";
    try{
      await k.change("moveItem",{id:p.id,from:p.cat,previous:p.group||"",cat:chosen.cat,group:chosen.group});
      k.toast("Đã chuyển đến "+chosen.label);
    }catch(error){
      if(!box.isConnected||error.stale)return;
      status.textContent=error.expired?"Phiên hết hạn. Đăng nhập lại để tiếp tục.":k.api.friendly(error.message);
    }finally{
      busy=false;submit.disabled=false;submit.removeAttribute("aria-busy");
    }
  };
}

function destination(s,p,select){
  const options=s.categories.flatMap(c=>{
    const path=pathName(s,c);
    return ["",...(c.groups||[])].filter(g=>g||!c.groups?.length||c.id===p.cat&&p.id&&!p.group).map(g=>[JSON.stringify([c.id,g]),g?path+" › "+g:path]);
  });
  if(!s.admin&&p.id)return '<input name="destination" type="hidden" value="'+encodeURIComponent(JSON.stringify([p.cat,p.group||""]))+'"><small>Vị trí do DEV quản lý</small>';
  return select("destination","Danh mục và mảng",options,JSON.stringify([p.cat,p.group||""]));
}
function branches(c,e,toast){
  const root=document.querySelector("#branches");
  let seq=0;
  function number(){
    [...root.children].forEach((node,i)=>node.querySelector("b").textContent="Mảng "+(i+1));
  }
  function add(name="",image=""){
    if(root.children.length>=20)return toast("Tối đa 20 mảng.");
    const block=document.createElement("div");
    block.className="branch-editor";block.dataset.previous=name;
    block.innerHTML='<div class="line"><b></b><button type="button" class="remove-group">Xóa mảng</button></div><label>Tên mảng<input required maxlength="48" value="'+e(name)+'" placeholder="Nhập tên mảng"></label>'+photoField("branch"+(++seq),"Ảnh mảng",image,e);
    block.querySelector("button").onclick=async()=>{
      if(name&&!await ask("Xóa mảng "+name+" khi lưu? Hàng trong mảng sẽ được giữ ở danh mục chính."))return;
      block.remove();number();
    };
    root.append(block);number();
    if(!name)block.querySelector("input").focus();
  }
  (c.groups||[]).forEach((name,i)=>add(name,c.groupImages?.[i]));
  document.querySelector("#new-branch").onclick=()=>add();
}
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
document.addEventListener("change", async event => {
  const input = event.target, box = input.closest(".local-photo");
  if (!box || !input.files?.length) return;
  let file = input.files[0];
  const status = box.querySelector("[role=status]");
  if (!file.size || file.size > 4000000 || !/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
    input.value = "";
    status.textContent = "Chọn ảnh JPG, PNG, WebP hoặc GIF tối đa 4 MB.";
    return;
  }
  input.value="";
  try{file=await adjust(file,box.dataset.photo==="banner"?"banner":"square")}
  catch(err){status.textContent=err.message;return}
  if(!file||!box.isConnected)return;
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
        if (drafts.get(box) === draft) preview(box,data,file.name);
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
    "<small>Thành viên cần đăng nhập shop và xác minh email. Admin chỉ được tạo danh mục, thêm hàng và hỗ trợ khách.</small>" +
    input("email","Gmail hoặc ID thành viên", "", "required autocomplete=off autocapitalize=none spellcheck=false") +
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
    soldByMe:"Đơn bán",
    users: "Người dùng",
    posts: "Bài viết",
    content: "Nội dung",
    settings: "Cấu hình",
    audit: "Nhật ký",
  };
  if (!s.admin) {
    for (const id of ["deposits", "orders", "users", "settings", "audit", "content", "posts"])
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
  const itemCats=new Map(s.items.map(p=>[p.id,p.cat]));
  if(!s.categories.some(c=>c.id===categoryFilter))categoryFilter="";
  const scope=new Set();
  function include(id){if(scope.has(id))return;scope.add(id);for(const x of s.categories.find(c=>c.id===id)?.links||[])include(x)}
  include(categoryFilter);
  const matches=o=>!categoryFilter||scope.has(o.category||itemCats.get(o.item));
  const byCategory='<div class="chips">'+[{id:"",name:"Tất cả"},...s.categories].map(c=>btn("scopeCat:"+c.id,e(c.id?pathName(s,c):c.name),categoryFilter===c.id?"chosen":"")).join("")+'</div>';
  const progress=o=>btn("fulfillment:"+o.id,e(o.progress||"Cập nhật đơn"),"","pencil");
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
            btn("member:"+u.code,"Hồ sơ")+btn("adjust:" + i, "Điều chỉnh ví") +
              btn("block:" + i, u.blocked ? "Mở mua" : "Khóa mua")+
              (u.mediaPolicy?.strikes?btn("clearMediaPolicy:"+i,"Gỡ cảnh cáo · "+u.mediaPolicy.strikes+" lần"):""),
          ),
        )
        .join("");
      break;
    case "soldByMe":
      tools=byCategory;out=(s.soldByMe||[]).filter(matches).map(o=>row(e(o.name)+" · "+money(o.price),e(o.id)+" · "+e(o.sku)+" · "+date(o.at)+" · "+status[o.status],o.status==="paid"?progress(o)+btn("delivery:"+o.id,"Xem nội dung"):"")).join("");
      break;
    case "orders":
      const removedOrders=new Set(s.archive?.orders||[]);
      tools=byCategory+btn("binOrders",binOrders?"Quay lại đơn hàng":"Thùng rác ("+removedOrders.size+")","","trash-2");
      out = s.orders.filter(o=>matches(o)&&removedOrders.has(o.id)===binOrders)
        .map((o) =>
          row(
            e(o.name) + " · " + money(o.price),
            o.id + (o.sku?" · "+o.sku:"") +
              " · " +
              name(o.uid) +
              " · " +
              date(o.at) +
              " · " +
              status[o.status] +
              " " +
              e(o.reason),
            btn("trashOrder:"+o.id,binOrders?"Khôi phục":"Xóa")+
            (!binOrders&&o.status === "paid"
              ? progress(o)+(o.mine || o.uid===s.me.uid ? btn("delivery:" + o.id, "Bàn giao"):"") +
                  btn("refund:" + o.id, "Hoàn tiền")
              : ""),
          ),
        )
        .join("");
      break;
    case "categories":
      tools = btn("category", "Thêm danh mục", "primary", "plus");
      out = s.categories.filter(c=>!parentOf(s,c.id))
        .map((c) =>
          row(
            e(c.name),
            e(c.id) + (c.hidden ? " · Ẩn" : "")+" · "+((c.groups?.length||0)+(c.links?.length||0))+" mảng",
            btn("manageCat:"+c.id,"Sản phẩm")+btn("catOrders:"+c.id,"Đơn hàng")+(s.admin && !demo ? btn("category:" + c.id, "Sửa") +
              btn("removeCategory:" + c.id, "Xóa") : ""),
          )+s.categories.filter(t=>parentOf(s,t.id)&&pathRoot(s,t)===c.id).map(t=>row("↳ "+e(pathName(s,t)),"Mảng",btn("manageCat:"+t.id,"Sản phẩm")+(s.admin?btn("category:"+t.id,"Sửa mảng")+btn("removeBranch:"+t.id,"Xóa mảng"):""))).join(""),
        )
        .join("");
      break;
    case "items":
      tools = demo
        ? "<small>Kho mẫu chỉ để xem. Dùng bản máy chủ để nhập và quản lý thông tin bàn giao.</small>"
        : `<div class="row">${btn("item", "Thêm acc", "primary", "plus")}${btn("goods","Thêm dịch vụ số")}${btn("csv", "Nhập CSV")}<a href="/assets/noel/template.csv" download>Tải mẫu CSV</a></div>`;
      tools+=byCategory;out = s.items.filter(p=>!categoryFilter||scope.has(p.cat))
        .map((p) =>
          row(
            e(p.name) + " · " + money(p.price),
            p.id + (p.group?" · "+e(p.group):"")+" · " + (p.stock ? status[p.status]+" · Còn "+p.stock : "Hết hàng") + " · "+p.sales+" đơn",
            (s.admin?btn("moveItem:"+p.id,"Di chuyển"):"")+
            ((s.admin||p.mine)&&(p.capacity||p.mine&&(p.batch||p.status!=="sold"))?btn("stock:"+p.id,"Tồn kho","","package"):"")+
            (p.mine&&p.capacity?btn("inventory:"+p.id,"Kho riêng","","lock-keyhole"):"")+
            (!(s.admin||p.mine) || (p.status==="sold"&&!p.batch) || demo ? "" :
              btn("item:"+p.id,p.mine?"Sửa / Nhập kho":"Sửa thông tin"))+(!s.admin||demo?"":btn("removeItem:"+p.id,"Xóa")),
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
          "<small>Tài khoản nhận tiền · " +
          e(s.settings.receiver?.owner) +
          " · " +
          e(s.settings.receiver?.account) +
          "</small>",
        "Lưu cài đặt",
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
        "Lưu cài đặt",
      );
      break;
    }
  }
  return `<div class="line"><h2>Quản trị <span class="role ${s.admin ? "role-dev" : "role-admin"}">${s.admin ? "DEV" : "ADMIN"}</span> ${demo ? "· Demo" : ""}</h2><div class="row">${s.admin?btn("studio","Giao diện & nhạc","","volume-2")+btn("publish","Thông báo","","bell")+btn("go:promos","Mã giảm giá","","ticket"):""}${btn("dashboard","Bảng nhanh","","layout-dashboard")}${btn("chat","Hộp thư hỗ trợ","primary","headphones")}${btn("refresh", "Cập nhật", "", "refresh-cw")}</div></div>${s.admin ? `<div class="panel row">Doanh thu ${money(amount)} · ${s.orders.length} đơn · ${count("sale")} đang bán · ${count("sold")} đã bán · ${pending} lệnh chờ</div>` : ""}<div class="chips tabs manage-bars">${Object.entries(
    tabs,
  )
    .map(([k, t]) => btn("section:" + k, t, section === k ? "chosen" : "",({deposits:"wallet",orders:"shopping-bag",items:"package",categories:"layout-grid",soldByMe:"store",users:"users",posts:"pencil",content:"book-open",settings:"settings",audit:"history"})[k]))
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
          btn("cropGallery:"+i,"Căn ảnh")+btn("removePhoto:" + i, "Xóa"),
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
    case "cropGallery":{
      const src=images[+v];
      if(!src?.startsWith("/media/"))return toast("Hãy chọn lại ảnh từ máy.");
      const photo=await adjust(await (await fetch(src)).blob());
      if(photo&&el.isConnected){
        images[+v]=(await api.api("upload",photo)).url;draw(k);
      }
      return;
    }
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
      if(!s.admin)return;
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
    case "manageCat":case "catOrders":categoryFilter=v;section=a==="manageCat"?"items":s.admin?"orders":"soldByMe";render();return;
    case "branchHub":
    case "branchForm":
    case "branchDrop":{
      if(!s.admin)return;
      const [key,kind,n]=(v||"").split(".");
      const c=s.categories.find(t=>t.id===key);
      if(!c)return modal("Thêm mảng",'<div class="stack">'+s.categories.map(t=>btn("branchForm:"+t.id,e(pathName(s,t)),"","plus")).join("")+btn("category","Tạo danh mục","primary","plus")+'</div>');
      if(a==="branchHub"){
        const rows=(c.groups||[]).map((name,i)=>[name,c.groupImages?.[i],"g."+i]);
        for(const id of c.links||[]){
          const sub=s.categories.find(t=>t.id===id);
          if(sub)rows.push([sub.name,sub.image,"c."+id]);
        }
        modal("Quản lý mảng",'<div class="stack branch-hub"><div class="line"><b>'+e(c.name)+'</b>'+btn("category:"+key,"Sửa danh mục","","pencil")+'</div>'+
          btn("branchForm:"+key,"Thêm mảng","primary","plus")+
          rows.map(([name,image,suffix])=>btn("branchForm:"+key+"."+suffix,(image?'<img alt="" src="'+e(image)+'">':"")+'<span>'+e(name)+'</span>',"branch-row","pencil")).join("")+'</div>');
        return;
      }
      const child=kind==="c"?s.categories.find(t=>t.id===n):null;
      const previous=child?child.name:kind?c.groups?.[+n]:"";
      if(kind&&!previous)return toast("Hãy tải lại danh sách mảng.");
      const img=child?child.image:kind?c.groupImages?.[+n]:"";
      const version=c.groupVersion||0,childVersion=child?.groupVersion||0;
      if(a==="branchDrop"){
        if(!kind||!await ask("Xóa mảng “"+previous+"”? Các sản phẩm sẽ chuyển về "+c.name+" và không bị xóa."))return;
        if(child)await change("removeBranch",{id:child.id,parent:key,version,childVersion});
        else await change("branch",{id:key,target:key,version,previous,remove:true});
        toast("Đã xóa mảng.");return;
      }
      const excluded=new Set();
      function exclude(t){
        if(!t||excluded.has(t.id))return;
        excluded.add(t.id);for(const id of t.links||[])exclude(s.categories.find(x=>x.id===id));
      }
      exclude(child);
      const options=s.categories.filter(t=>!excluded.has(t.id)).map(t=>[t.id,pathName(s,t)+(t.hidden?" · Ẩn":"")]);
      const fields={id:key,previous,version,child:child?.id||"",childVersion};
      modal(kind?"Chỉnh sửa mảng":"Thêm mảng",form("branch",
        Object.entries(fields).map(([k,val])=>'<input type="hidden" name="'+k+'" value="'+e(val)+'">').join("")+
        input("name","Tên mảng",previous,'required maxlength="'+(child?60:48)+'" placeholder="Tên hiển thị trong shop"')+
        photoField("image","Ảnh mảng",img,e)+
        select("target",kind?"Di chuyển đến":"Danh mục",options,key)+
        '<div class="position-row"><label>Vị trí<input type="number" name="position" min="1" required inputmode="numeric"></label><small></small></div>'+
        (kind?'<small>Khi chuyển mảng, ảnh và sản phẩm đi cùng. Người bán và giá không đổi.</small>':""),
        kind?"Lưu thay đổi":"Tạo mảng")+
        '<div class="line branch-nav">'+btn("branchHub:"+key,"Danh sách mảng","","chevron-left")+(kind?btn("branchDrop:"+v,"Xóa mảng","drop-branch","trash-2"):"")+'</div>');
      const field=$('dialog [name=target]'),pos=$('dialog [name=position]');
      field.onchange=()=>{
        const dst=s.categories.find(t=>t.id===field.value);
        const list=(child?dst.links:dst.groups)||[];
        const stay=dst===c&&kind;
        pos.max=list.length+(stay?0:1);
        pos.value=stay?(child?list.indexOf(n):Number(n))+1:pos.max;
        pos.closest(".position-row").querySelector("small").textContent="Từ 1 đến "+pos.max;
        field.dataset.version=dst.groupVersion||0;
      };
      field.onchange();return;
    }
    case "scopeCat":categoryFilter=v;render();return;
    case "stock":{
      const p=s.items.find(t=>t.id===v);
      if(!p||!(s.admin||p.mine))return;
      const canAdd=p.mine&&(p.batch||p.status!=="sold");
      const limit=canAdd?Math.min(500,p.capacity+100):p.capacity;
      modal("Chỉnh tồn kho",form("stock",hidden(v,e)+
        '<b>'+e(p.name)+'</b><small>Trong kho: '+p.capacity+' · Đang mở bán: '+p.stock+'</small>'+
        '<input type="hidden" name="previous" value="'+p.stock+'"><input type="hidden" name="capacity" value="'+p.capacity+'">'+
        '<div class="stock-step"><button type="button" aria-label="Giảm một">−</button><label>Số lượng mở bán<input type="number" required name="quantity" min="0" step="1" max="'+limit+'" inputmode="numeric" value="'+p.stock+'"></label><button type="button" aria-label="Tăng một">+</button></div>'+
        '<div class="stock-presets"><button type="button">Hết hàng</button><button type="button">Mở bán tất cả</button></div>'+
        '<small>Đặt 0 để tạm ngừng bán. '+(canAdd?'Tăng vượt số đang có để nhập thêm hàng.':'Chỉ người đăng được nhập thêm hàng.')+'</small>'+
        (canAdd?'<div class="stock-presets"><button type="button" id="add-units">+ Nhập thêm hàng</button></div><fieldset hidden disabled style="min-width:0;border:0;padding:0;margin:0"><div class="stack"><strong aria-live="polite"></strong>'+
        (p.digital?tick("shared","Dùng chung hướng dẫn mới cho các lượt dịch vụ này",false):"")+
        '<label>Nội dung bàn giao mới<textarea name="payload" rows="4" required maxlength="64000" autocomplete="off" spellcheck="false"></textarea></label><small class="unit-count"></small><small>Mỗi phần cách nhau bằng một dòng chỉ có --- . Không cần nhập lại hàng cũ.</small></div></fieldset>':""),"Lưu tồn kho"));
      const count=$('dialog [name=quantity]'),formEl=count.form;
      const [down,up]=formEl.querySelectorAll(".stock-step button");
      const [zero,all]=formEl.querySelectorAll(".stock-presets button");
      const extra=formEl.querySelector("fieldset"),add=formEl.querySelector("#add-units");
      const payload=formEl.elements.namedItem("payload"),shared=formEl.elements.namedItem("shared");
      function synchronize(){
        const q=count.valueAsNumber,valid=Number.isSafeInteger(q)&&q>=0&&q<=limit;
        down.disabled=!(q>0);up.disabled=q>=limit;
        count.setCustomValidity(valid?"":"Nhập số nguyên từ 0 đến "+limit+".");
        if(!extra)return;
        const needed=q-p.capacity;
        add.disabled=p.capacity>=limit||needed>0;
        extra.hidden=extra.disabled=!valid||needed<=0;
        if(extra.disabled)return;
        extra.querySelector("strong").textContent="Nhập thêm "+needed+" phần · Tổng "+q;
        const parts=payload.value.trim()?payload.value.trim().split(/^---[ \t]*\r?$/m).map(t=>t.trim()):[];
        const expected=shared?.checked?1:needed;
        const message=parts.length!==expected?"Cần nhập đúng "+expected+" phần mới.":parts.some(x=>!x||x.length>16000)?"Mỗi phần cần từ 1 đến 16.000 ký tự.":!p.digital&&new Set(parts).size!==parts.length?"Các tài khoản mới không được trùng nhau.":"";
        payload.setCustomValidity(message);
        extra.querySelector(".unit-count").textContent="Đã nhập "+parts.length+"/"+expected+". "+message;
      }
      function fill(q){count.value=Math.max(0,Math.min(limit,Math.trunc(q)));synchronize()}
      down.onclick=()=>fill(+count.value-1);up.onclick=()=>fill(+count.value+1);
      zero.onclick=()=>fill(0);all.onclick=()=>fill(p.capacity);
      if(add)add.onclick=()=>{fill(p.capacity+1);payload.focus()};
      if(payload)payload.oninput=synchronize;
      if(shared)shared.onchange=synchronize;
      count.oninput=synchronize;synchronize();
      return;
    }
    case "fulfillment":{
      const o=[...s.orders,...(s.soldByMe||[])].find(t=>t.id===v);
      if(!o||!(s.admin||o.mine))return;
      modal("Cập nhật đơn",form("fulfillment",hidden(v,e)+'<b>'+e(o.name)+'</b><small>'+e(o.id)+' · '+money(o.price)+'</small>'+
        '<input type="hidden" name="previous" value="'+e(o.progress||"")+'">'+
        select("progress","Tiến độ",["Đã tiếp nhận","Đang xử lý","Cần liên hệ","Hoàn tất"].map(t=>[t,t]),o.progress)+
        '<small>Khách sẽ thấy tiến độ trong Đơn mua. Số tiền và nội dung bàn giao không đổi.</small>',"Lưu tiến độ"));
      return;
    }
    case "section":
      section = v;
      render();
      return;
    case "status":
      filter = v;
      render();
      return;
    case "clearMediaPolicy":
      if(s.admin&&user?.mediaPolicy&&await ask("Gỡ khóa và đặt lại số lần vi phạm hình ảnh của "+user.name+"?"))
        await change("clearMediaPolicy",{id:user.uid,previous:user.mediaPolicy.strikes});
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
    case "removeBranch":{
      const parent=parentOf(s,v);
      if(!s.admin||!parent)return;
      if(await ask("Xóa mảng này và chuyển các sản phẩm về "+parent.name+"?")){
        await change("removeBranch",{id:v,parent:parent.id});
        toast("Đã xóa mảng và giữ lại sản phẩm.");
      }
      return;
    }
    case "moveItem":{
      const p=s.items.find(t=>t.id===v);
      if(!s.admin||!p)return toast("Không tìm thấy sản phẩm để chuyển.");
      return moveDialog(k,p);
    }
    case "binOrders":binOrders=!binOrders;render();return;
    case "trashOrder":{
      if(!s.admin)return;
      const restore=binOrders;
      if(await ask(restore?"Khôi phục đơn "+v+"?":"Chuyển đơn "+v+" vào thùng rác? Khách vẫn có thể xem nội dung đã mua.")){
        await change("archive",{scope:"order",id:v,restore});
        toast(restore?"Đã khôi phục đơn.":"Đã chuyển vào thùng rác.");
      }
      return;
    }
    case "category": {
      if(v && !s.admin)return;
      let c = s.categories.find((c) => c.id === v) || {};
      modal(
        parentOf(s,v)?"Chỉnh sửa mảng":"Danh mục",
        form(
          a,
          input(
            "id",
            parentOf(s,v)?"Mã mảng":"Mã danh mục (chữ, số, dấu -)",
            v,
            v ? "readonly" : 'required maxlength=40 autocapitalize=none spellcheck=false pattern="[a-zA-Z0-9\\-]+"',
          ) +
            input("name", "Tên", c.name, "required maxlength=60") +
            '<section class="branch-list"><div class="line"><b>Các mảng</b><button type="button" id="new-branch">+ Thêm mảng</button></div><div id="branches"></div></section>'+
            (s.admin&&s.categories.some(t=>t.id!==v)?'<details class="linked"><summary>Đưa danh mục có sẵn vào mảng</summary><small>Mục được chọn chỉ hiện bên trong danh mục này. Bỏ chọn để tách ra thành danh mục riêng.</small>'+s.categories.filter(t=>t.id!==v&&(c.links?.includes(t.id)||!parentOf(s,t.id))).map(t=>'<label><input type="checkbox" name="links" value="'+e(t.id)+'" '+(c.links?.includes(t.id)?"checked":"")+'>'+e(t.name)+'</label>').join("")+'</details>':"")+
            photoField("image",parentOf(s,v)?"Ảnh mảng":"Ảnh danh mục",c.image,e) +
            `<label>Mô tả<textarea name="description" rows="3" maxlength="800">${e(c.description || "")}</textarea></label>` +
            input("rank", "Thứ tự", c.rank || 0, "type=number min=0") +
            tick("hidden", "Ẩn", c.hidden),
          parentOf(s,v)?"Lưu mảng":"Lưu danh mục",
        ),
      );
      branches(c,e,toast);
      $("#branches").dataset.version=c.groupVersion||0;
      return;
    }
    case "goods":
    case "item": {
      const p = s.items.find((p) => p.id === v) || {};
      if(v&&!s.admin&&!p.mine)return;
      const digital=a==="goods"||!!p.digital;
      if(!s.categories.length){toast("Tạo danh mục trước khi đăng sản phẩm.");return;}
      images = [...(p.images || [])];
      const canAdd=!v||p.mine;
      const place=p.cat||k.locationInShop?.cat||categoryFilter||s.categories[0].id;
      const secret=canAdd?`<label>${v?"Nhập thêm hàng (để trống nếu chỉ sửa thông tin)":"Nội dung ẩn"}<textarea name="payload" autocomplete="off" spellcheck="false" maxlength="64000" rows="3" placeholder="Chỉ người tạo và người mua phần này xem được"></textarea></label>
        ${digital?'<label>Số lượt dùng chung hướng dẫn mới<input type="number" name="copies" min="1" max="100" step="1" value="1" inputmode="numeric"></label><small>Chỉ tăng khi dùng chung một hướng dẫn. Nếu mỗi lượt có nội dung riêng, giữ 1 và nhập nhiều phần.</small>':""}
        <small id="incoming-units" role="status"></small>
        <details class="more-sale"><summary>Nhập nhiều phần hoặc tệp TXT</summary><small>Mỗi phần dành cho một người mua. Ngăn cách bằng một dòng chỉ có --- hoặc chọn mỗi tệp cho một phần. Tối đa 100 phần/lần.</small><input type="file" multiple accept=".txt,text/plain" id="stock-files"></details>`:"";
      modal(v?"Chỉnh sửa sản phẩm":digital?"Đăng dịch vụ số":"Đăng tài khoản",
        form("item",`<div class="sell-stack">
        ${hidden(v||"",e)}${digital?'<input type="hidden" name="digital" value="yes">':""}
        ${input("name","Tiêu đề",p.name,'required maxlength=110 placeholder="Ví dụ: Acc Mochi V2"')}
        <label>Nội dung<textarea name="description" rows="3" maxlength="3000" placeholder="Mô tả công khai">${e(p.description||"")}</textarea></label>
        ${secret}
        ${destination(s,{...p,cat:place,group:v?p.group:k.locationInShop?.group},select)}
        <div class="pair">${input("price","Giá (đ)",p.price,"type=number min=1 required inputmode=numeric")}${select("status","Trạng thái",[["sale","Đang bán"],["hidden","Ẩn"]],p.status==="hidden"?"hidden":"sale")}</div>
        <label>Ảnh sản phẩm<input type=file id="upload" multiple accept="image/png,image/jpeg,image/webp,image/gif"></label>
        <div id="gallery" class="stack"></div>
        <details class="more-sale"><summary>Thông tin thêm</summary>
        ${s.admin?tick("featured","Nổi bật",p.featured):""}
        ${input("warranty","Hướng dẫn và bảo hành",p.warranty)}
        ${digital?"":'<div class="pair">'+Object.entries({level:"Cấp độ",sea:"Vùng biển",race:"Tộc",fruit:"Trái",gear:"Vật phẩm",mastery:"Thông thạo",beli:"Beli",fragments:"Mảnh"}).map(([key,title])=>input(key,title,p[key],["level","sea"].includes(key)?"type=number min=1":"")).join("")+'</div>'}
        </details></div>`,v?"Lưu thay đổi":"Đăng bán"),true);
      draw(k);
      if(canAdd){
        const field=$("dialog textarea[name=payload]"),copies=field.form.elements.namedItem("copies");
        const update=()=>{
          const parts=field.value.trim()?field.value.trim().split(/^---[ \t]*\r?$/m).map(t=>t.trim()):[];
          const n=copies?.valueAsNumber||1;
          const message=n>1&&parts.length!==1?"Nhập đúng một hướng dẫn dùng chung.":parts.some(x=>!x||x.length>16000)?"Mỗi phần cần 1–16.000 ký tự.":parts.length>100?"Tối đa 100 phần mỗi lần.":"";
          field.setCustomValidity(message);
          $("#incoming-units").textContent=message||("Nhập thêm: "+parts.length*n+" · Tổng trong kho: "+((p.capacity||0)+parts.length*n));
        };
        field.oninput=update;
        if(copies)copies.oninput=update;
        update();
      }
      if(canAdd) $("#stock-files").onchange=async ev=>{
        const picker=ev.target,field=picker.form.elements.namedItem("payload");
        if(!picker.files.length)return;
        busy=true;field.readOnly=true;
        try {
          const files=[...picker.files];
          if(files.length>100 || files.some(f=>f.size>64000 || !/\.txt$/i.test(f.name)))throw Error("Chọn tối đa 100 tệp TXT nhỏ.");
          const blocks=await Promise.all(files.map(f=>f.text()));
          if(blocks.some(x=>!x.trim() || x.length>16000 || /^---[ \t]*\r?$/m.test(x)))throw Error("Kiểm tra tệp rỗng, quá dài hoặc có dòng ---.");
          const text=[field.value,...blocks].filter(x=>x.trim()).join("\n---\n");
          if(text.length>64000)throw Error("Tổng nội dung quá 64.000 ký tự.");
          field.value=text;if(field.isConnected)field.oninput();
          toast("Đã thêm "+blocks.length+" phần vào bản nhập.");
        }catch(error){toast(error.message)}
        finally{picker.value="";busy=false;field.readOnly=false;}
      };
      $("#upload").onchange = async (ev) => {
        busy = true;
        try {
          for (const f of ev.target.files) {
            if (images.length >= 10 || f.size > 4000000)
              throw Error("Ảnh vượt giới hạn.");
            const candidate=await adjust(f);
            if(!candidate||!ev.target.isConnected)continue;
            const r = await api.api("upload",candidate);
            if (!ev.target.isConnected) return;
            images.push(r.url);
            draw(k);
          }
        } catch (ex) {
          toast(ex.message);
        } finally {
          ev.target.value="";busy = false;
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
        let bad = false;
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
              s.categories.some((c) => c.id === x.cat) &&
              x.name &&
              [x.price, x.level, x.sea].every(
                (n) => Number.isSafeInteger(n) && n > 0,
              ) &&
              x.sea <= 3 &&
              ["sale", "draft", "hidden"].includes(x.status) &&
              (x.status !== "sale" || (x.username && x.password));

            if (!ok) bad = true;
            return row(
              "Dòng " + (i + 2),
              ok
                ? e(x.name) + " · " + money(x.price)
                : "Thông tin chưa hợp lệ",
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
  if(op==="branch"){
    if(!s.admin)return;
    if(!b.name.trim())throw Error("Nhập tên mảng trước khi lưu.");
    b.version=Number(b.version);b.childVersion=Number(b.childVersion);
    b.position=Number(b.position);b.targetVersion=Number(f.elements.namedItem("target").dataset.version);
    if(!await savePhotos(f,b,api)||!f.isConnected)return;
    await change(op,b);toast(b.previous?"Đã cập nhật mảng.":"Đã thêm mảng.");return;
  }
  if(op==="stock"){
    if(!/^\d+$/.test(b.quantity))throw Error("Nhập số nguyên từ 0 trở lên.");
    b.shared=b.shared==="on";
    for(const key of ["quantity","capacity","previous"])b[key]=Number(b[key]);
  }
  if (op === "role") {
    b.grant = b.role === "give";
    if(!await ask((b.grant?"Cấp quyền Admin cho ":"Thu hồi quyền Admin của ")+b.email.trim()+"?"))return;
  }
  if (op === "block") b.blocked = b.toggle === "true";
  if(op==="item"){
    [b.cat,b.group]=JSON.parse(b.destination.startsWith("%")?decodeURIComponent(b.destination):b.destination);
    delete b.destination;
    if(b.copies!==undefined)b.copies=Number(b.copies);
    b.digital=b.digital==="yes";b.images = images;
    b.new = !b.id;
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
    if(s.admin)b.links=new FormData(f).getAll("links");
    b.new = !f.elements.namedItem("id").readOnly;
    b.name=b.name.trim().replace(/(^|[^\p{L}\p{N}\p{M}])(\p{L})/gu,(_,gap,ch)=>gap+ch.toLocaleUpperCase("vi-VN"));
    if (!b.name || !/^[a-zA-Z0-9-]{1,40}$/.test(b.id)) throw Error("Kiểm tra tên và mã danh mục.");
    if (b.new && s.categories.some(c=>c.id===b.id)) throw Error("Mã danh mục đã tồn tại. Hãy sửa danh mục cũ hoặc chọn mã khác.");
  }
  if (["category","content"].includes(op)) {
    const submit = f.querySelector("button.primary");
    const text = submit.textContent;
    try {
      submit.textContent = "Đang chuẩn bị…";
      if (!await savePhotos(f,b,api) || !f.isConnected) return;
      submit.textContent = "Đang lưu…";
      if(op==="category"){
        b.version=Number(f.querySelector("#branches").dataset.version);
        b.sections=[...f.querySelectorAll(".branch-editor")].map(node=>{
          const key=node.querySelector(".local-photo").dataset.photo;
          const image=b[key];delete b[key];
          return {previous:node.dataset.previous,name:node.querySelector("input").value.trim(),image};
        });
      }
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
    toast(op==="category"?"Đã lưu danh mục.":"Đã lưu cài đặt.");
    return;
  }
  const result = await change(op, b);
  rows = [];
  toast(result.review ? "Lệnh cần kiểm tra. Chưa cộng tiền." : "Đã cập nhật.");
}


