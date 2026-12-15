import {bindMedia} from "./media-picker.js";
import {adjust} from "./adjust.js";
import {editLinks,contact} from "./contacts.js";

import {recovery,leaveRecovery,checkLink,finishReset,retryLink,sent,passwordFields} from "./recovery.js";
import {enhance,guardFiles,picking,releaseFiles,dismissChoices} from "./controls.js";
import { startup } from "./startup.js";
import { settingsPage,promotionList,editPromotion,promotionData,startPurchase,applyPromo,confirmData } from "./perks.js";
import { decorate,studio,studioSubmit,player,announce } from "./studio.js";
import { profileChanges } from "./framing.js";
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
  `<svg data-symbol="${e(n)}" aria-hidden="true" viewBox="0 0 24 24">${icons[n] || ""}</svg>`;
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
  sold: "Hết hàng",
  paid: "Đã mua",
  refunded: "Đã hoàn",
  draft: "Bản nháp",
  hidden: "Đã ẩn",
};
const labels = {
  promo:"Quản lý mã",savePromo:"Lưu mã ưu đãi",
  deposit: "Nạp tiền",
  review: "Yêu cầu kiểm tra",
  buy: "Mua hàng",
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
  branch:"Quản lý mảng",removeBranch:"Xóa mảng",moveItem:"Di chuyển sản phẩm",stock:"Chỉnh tồn kho",fulfillment:"Cập nhật đơn",editPhoto:"Sửa ảnh", upload: "Tải ảnh",
};
const accountRoutes=["wallet","profile","orders","dev","payment","promos"];
const authRoutes=["register","login","reset"];
const waitBlock='<div class="page-wait" role="status"><i class="spinner"></i> Đang tải…</div>';
const restoring=localStorage.getItem("nx-signed")==="yes";
let navigation=0, amountDraft="";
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
let editMode=false;
const editing=()=>!!s.admin&&editMode;
const editOwn=row=>s.admin?editing():!!(s.editor&&row.mine);
function toggleStoreTools(){
  if(!s.admin)return;
  editMode=!editMode;
  close();
  if(["home","shop","item"].includes(page)){
    const left=$(".shop-branches")?.scrollLeft||0;
    render();
    const shelf=$(".shop-branches");
    if(shelf)shelf.scrollLeft=left;
  }else{
    $(".instant-panel")?.classList.toggle("editing",editing());
  }
  toast(editMode?"Đã bật chỉnh sửa trên trang chủ và shop.":"Đã ẩn các nút chỉnh sửa.");
}
let paymentTimer, paymentGeneration=0;
const hub=makeHub({get:()=>s,api:api.api,modal,close,go,btn,e,icon,money,date,form,input,toast,err,labels});
// Remove only the retired local editor cache, never sessions or shop data.
try {
  for (const key of Object.keys(localStorage)) if(key.startsWith("nx:work:"))localStorage.removeItem(key);
  indexedDB.deleteDatabase("nx-workspace");
}catch{}
const support=createSupport({api:api.api,state:()=>s,login:()=>login("login"),icon,e});
const empty = (t) => `<p class="empty">${t || "Chưa có dữ liệu."}</p>`;
function toast(t) {
  let box = $("#toast");
  box.setAttribute("role","status");
  (dialog.open ? dialog : document.body).append(box);
  box.textContent = api.friendly(t);
  box.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove("show"), 3100);
}
guardFiles(dialog);
bindMedia(dialog,api.api,icon);
let modalPath="";
function close() {
  dismissChoices();
  releaseFiles();
  modalPath="";
  hub.stop();
  if ($("#toast")) document.body.append($("#toast"));
  dialog.close();
  dialog.innerHTML = "";
  dialog.className="";
  document.body.classList.remove("drawer-open");
}
function modal(title, html, wide = false) {
  close();
  dialog.className = wide ? "wide" : "";
  dialog.innerHTML = `<div class="line"><h2>${title}</h2>${btn("close", '<span class="sr">Đóng</span>', "square", "x")}</div>${html}`;
  enhance(dialog);
  modalPath=location.href;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.oncancel = (ev) => {
  if(ev.target!==dialog)return;
  ev.preventDefault();
  if(picking()){releaseFiles();return}
  close();
};
function set(data) {
  if(!data.admin||data.me?.uid!==me?.uid)editMode=false;
  s = data;
  me = s.me;
  support.update();
  try {likes=JSON.parse(localStorage.getItem("fav-"+(me?.uid||"guest"))||"[]");if(!Array.isArray(likes))likes=[];}catch{likes=[];}
}
const codeStatus = (d) =>
  d.status === "pending" && d.late ? "Hết hạn" : status[d.status];
function brand() {
  return `<a href="#home" class="logo">${s.settings.logo?'<img src="'+e(s.settings.logo)+'" alt="Noxeras">':'<span class="wordmark"><i></i>Noxeras</span>'}</a>`;
}
function header() {
  const iconBtn=(act,label,i,cls="")=>btn(act,'<span class="sr">'+label+'</span>',"top-icon "+cls,i);
  $("header").innerHTML = `<div class="wrap bar">
  ${iconBtn("menu","Mở menu","menu","menu-trigger")}${brand()}
  <form class="search" data-op="search">${icon("search")}<input name="q" aria-label="Tìm tài khoản" placeholder="Tìm tài khoản…" value="${e(query)}"></form>
  <div class="top-actions">${s.admin||s.editor?iconBtn("dashboard","Quản trị nhanh","layout-grid","instant-panel"+(editing()?" editing":"")):""}${s.settings.music?.length?iconBtn("player","Music • Noxeras","volume-2","speaker"):""}${iconBtn("search","Tìm kiếm","search","compact-search")}${iconBtn("notifications","Thông báo","bell","notice-trigger")}
  ${me?`<a class="balance" href="#wallet">${icon("wallet")}${money(me.balance)}</a><button class="avatar" data-act="go:profile" aria-label="Trang cá nhân">${hub.avatar()}</button>`:s.loading&&restoring?'<i class="spinner" aria-label="Đang tải hồ sơ"></i>':btn("login","Đăng nhập","primary")}</div></div>`;
  $("footer").innerHTML=`<div class="wrap partnership"><small>© ${new Date().getFullYear()} Noxeras × Verox · Bảo lưu mọi quyền.</small></div>`;
}
function drawer(){
  support.hide();
  const entry=(act,label,i)=>btn(act,'<span>'+label+'</span>'+icon("chevron-right"),"drawer-link"+(act==="go:"+page?" selected":""),i);
  const route=id=>entry("go:"+id,routes[id][1],id==="preferences"?"settings":routes[id][2]);
  const role=s.admin?"DEV":s.editor?"ADMIN":"";
  const account=me?`<button type="button" class="drawer-user" data-act="go:profile">${hub.avatar()}<span><strong>${e(me.name)} ${role?'<b class="role role-dev">'+role+'</b>':""}</strong><small>${money(me.balance)}</small></span>${icon("chevron-right")}</button>`:s.loading&&restoring?waitBlock:`<div class="drawer-auth">${btn("login","Đăng nhập","primary")}${btn("register","Đăng ký")}</div>`;
  const manage=role?`<div class="drawer-group">${entry("dashboard","Bảng quản trị nhanh","layout-dashboard")}${route("dev")}${s.admin?route("promos"):""}</div>`:"";
  modal("Menu",`<div class="drawer-inner">${account}
    <div class="drawer-group">${route("home")}${route("shop")}${route("wallet")}${route("orders")}${entry("fav","Yêu thích","heart")}</div>
    <div class="drawer-group">${route("profile")}${route("notifications")}${route("preferences")}${route("news")}</div>
    ${manage}<div class="drawer-group">${entry("chat","Nhắn cho shop","headphones")}${route("help")}${route("sitemap")}</div>
    ${me?entry("logout","Đăng xuất","log-out"):""}</div>`);
  hub.positionAvatars();dialog.className="drawer";
  document.body.classList.add("drawer-open");
}
dialog.addEventListener("click",ev=>{
  if(ev.target!==dialog||!dialog.classList.contains("drawer"))return;
  const r=dialog.getBoundingClientRect();
  if(ev.clientX>r.right||ev.clientX<r.left)close();
});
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
function roots(){
  const children=new Set(s.categories.flatMap(c=>c.links||[]));
  return s.categories.filter(c=>!c.hidden&&!children.has(c.id)).sort((a,b)=>a.rank-b.rank);
}
function cats(){
  const visible=new Set();
  for(const root of roots())for(const id of related(s.categories.filter(c=>!c.hidden),root.id))visible.add(id);
  return s.categories.filter(c=>visible.has(c.id));
}
function tileArt(name){
  const types=[["gamepad-2",/acc|tài khoản|game/i],["zap",/cày|dịch vụ/i],["gift",/quà|gift/i],["ticket",/pass|mã/i],["gem",/vật phẩm|trái/i]];
  const mark=types.find(([,test])=>test.test(name))?.[0]||"layers";
  return '<i class="tile-art" aria-hidden="true">'+icon(mark)+'</i>';
}
function pen(action,label){
  return editing()?btn(action,'<span class="sr">'+e(label)+'</span>',"branch-pen","pencil"):"";
}
function aisle(c,f,hasBranches){
  const available=cats(),trail=[],seen=new Set();
  for(let t=c;t&&!seen.has(t.id);t=available.find(parent=>parent.links?.includes(t.id))){
    seen.add(t.id);trail.unshift(t);
  }
  const leaf=f.group||(f.direct?"Mục khác":"");
  const crumbs=btn("cat:","Danh mục","","layout-grid")+trail.map(t=>icon("chevron-right")+
    (t===c&&!leaf?'<b>'+e(t.name)+'</b>':btn("cat:"+t.id,e(t.name)))).join("")+(leaf?icon("chevron-right")+'<b>'+e(leaf)+'</b>':"");
  const overview=hasBranches&&!leaf;
  const tools=(editing()&&!leaf?btn("branchForm:"+c.id,"Thêm mảng","","plus")+pen("branchHub:"+c.id,"Quản lý mảng"):"")+
    (!overview&&!f.direct&&(s.admin?editing():s.editor)?btn("item","Đăng tài khoản","","plus")+btn("goods","Đăng dịch vụ","","package"):"");
  return '<section class="shop-step"><nav class="shop-trail" aria-label="Vị trí trong shop">'+crumbs+'</nav>'+
    '<div class="line heading"><h2>'+e(leaf||c.name)+'</h2>'+(!overview?btn("filter","Bộ lọc","","sliders-horizontal"):"")+'</div>'+
    (tools?'<div class="row quick-add">'+tools+'</div>':"")+
    (overview?groupView(c):"")+'</section>';
}
function browse(nextCat="",nextFilters={},nextPage=1,nextQuery=""){
  remember();
  ++navigation;close();support.hide();clear();
  cat=nextCat;filters=nextFilters;pg=nextPage;query=nextQuery;
  window.history.pushState({cat,filters,pg,query,y:0},"",url("shop"));
  render();window.scrollTo(0,0);
}
let stopRail=()=>{};
function animateBranches(rail){
  stopRail();stopRail=()=>{};
  if(!rail||!window.ResizeObserver||!window.IntersectionObserver)return;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  let frame=0,last=0,dir=1,position=rail.scrollLeft,until=performance.now()+1400;
  let hover=false,touch=false,visible=true;
  const abort=new AbortController(),opts={signal:abort.signal,passive:true};
  function pause(){until=performance.now()+3500;last=0}
  rail.addEventListener("pointerenter",e=>{hover=e.pointerType==="mouse"},opts);
  rail.addEventListener("pointerleave",()=>{hover=false},opts);
  rail.addEventListener("pointerdown",()=>{touch=true;pause()},opts);
  for(const event of ["pointerup","pointercancel"])window.addEventListener(event,()=>{if(touch){touch=false;pause()}},opts);
  for(const event of ["wheel","keydown","touchend"])rail.addEventListener(event,pause,opts);
  rail.addEventListener("scroll",()=>{if(Math.abs(rail.scrollLeft-position)>1.5){position=rail.scrollLeft;pause()}},opts);
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)wake()});
  observer.observe(rail);
  function wake(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(step)}
  function step(now){
    frame=0;
    const max=rail.scrollWidth-rail.clientWidth;
    if(!visible||document.hidden||max<2||motion.matches||document.body.classList.contains("still"))return;
    if(now<until||hover||touch||dialog.open||rail.matches(":focus-visible")||rail.querySelector(":focus-visible")||document.body.classList.contains("drawer-open")){
      last=0;position=rail.scrollLeft;
    }else{
      position=Math.min(max,Math.max(0,position+dir*Math.min(50,now-(last||now))*.014));
      last=now;
      rail.scrollLeft=position;
      if((position>=max&&dir>0)||(position<=0&&dir<0)){dir*=-1;until=now+1150}
    }
    wake();
  }
  const size=new ResizeObserver(wake);size.observe(rail);
  document.addEventListener("visibilitychange",wake,opts);
  motion.addEventListener("change",wake,opts);
  const active=new MutationObserver(wake);active.observe(document.body,{attributes:true,attributeFilter:["class"]});
  stopRail=()=>{cancelAnimationFrame(frame);abort.abort();size.disconnect();observer.disconnect();active.disconnect()};
  wake();
}

function groupView(c){
  const available=cats(),goods=products();
  const entries=(c.groups||[]).map((name,i)=>({name,edit:c.id+".g."+i,image:c.groupImages?.[i],action:"group:"+(i+1),count:goods.filter(t=>t.cat===c.id&&t.group===name).length}));
  for(const key of c.links||[]){
    const child=available.find(t=>t.id===key);
    if(!child)continue;
    const ids=related(available,key);
    entries.push({name:child.name,edit:c.id+".c."+key,image:child.image,action:"cat:"+key,count:goods.filter(t=>ids.has(t.cat)).length});
  }
  const direct=goods.filter(t=>t.cat===c.id&&!t.group);
  if(direct.length)entries.push({name:"Mục khác",action:"directGoods",count:direct.length});
  return '<div class="branch-shelf shop-branches" role="region" aria-label="Các mảng trong danh mục" tabindex="0">'+entries.map(g=>
    '<div class="branch-cell">'+btn(g.action,(g.image?'<img loading="lazy" alt="" src="'+e(g.image)+'">':tileArt(g.name))+
    '<span>'+e(g.name)+'</span><small>'+g.count+' sản phẩm</small>')+(g.edit?pen("branchForm:"+g.edit,"Sửa "+g.name):"")+'</div>'
  ).join("")+'</div>';
}
const products = () => {const visible=new Set(cats().map(c=>c.id));return s.items.filter(
    (p) =>
      ["sale", "sold"].includes(p.status) && visible.has(p.cat),
  );};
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
function stockLine(p){
  if(!p.stock)return '<div class="stock-line out"><span>Hết hàng</span></div>';
  return `<div class="stock-line${p.stock?"":" out"}"><span>${p.stock?"Còn hàng · "+p.stock:"Hết hàng"}</span><small>${p.sales||0} đơn</small></div>`;
}
function related(groups,root){
  const index=new Map(groups.map(c=>[c.id,c])),seen=new Set();
  function visit(key){
    if(seen.has(key)||!index.has(key))return;
    seen.add(key);
    for(const child of index.get(key).links||[])visit(child);
  }
  visit(root);return seen;
}
function shelves(shop=false){
  const groups=roots(),all=cats();
  if(!groups.length)return editing()?btn("category","Thêm danh mục","primary","plus"):"";
  const totals=new Map(all.map(c=>[c.id,{units:0,sales:0}]));
  for(const p of s.items){
    const g=totals.get(p.cat);
    if(!g || !["sale","sold"].includes(p.status))continue;
    if(p.status==="sale")g.units+=p.stock||0;
    g.sales+=p.sales||0;
  }
  return '<div class="line heading"><h2>'+icon("layout-grid")+'Danh mục</h2>'+btn("allGoods","Tất cả sản phẩm","","chevron-right")+'</div>'+
    (editing()?'<div class="row quick-add">'+btn("branchForm:","Thêm mảng","","plus")+btn("category","Thêm danh mục","","layers")+'</div>':"")+
    '<div class="shelf-grid">'+groups.map(c=>{
    const g={units:0,sales:0};
    for(const key of related(all,c.id)){const part=totals.get(key);g.units+=part.units;g.sales+=part.sales}
    return '<div class="shelf-wrap">'+btn("shelf:"+c.id,(c.image?'<img loading="lazy" alt="" src="'+e(c.image)+'">':tileArt(c.name))+
      '<span><b>'+e(c.name)+'</b><small>'+(g.units?'Còn '+g.units:'Hết hàng')+' · '+g.sales+' đơn</small></span>',"shelf")+photoTool(c,"category")+pen("branchHub:"+c.id,"Quản lý mảng "+c.name)+"</div>";
  }).join("")+'</div>';
}
function photoTool(row,kind){
  return editOwn(row)?btn((kind==="category"?"catpic:":"itempic:")+row.id,'<span class="sr">Chỉnh ảnh</span>',"edit-shot","camera"):"";
}
function card(p) {
  return `<article class="card" data-product="${e(p.id)}">${photoTool(p,"item")}<a href="#item/${p.id}"><div class="cover ${p.images.length ? "" : "plain"}">${p.images.length ? `<img loading="lazy" alt="" src="${e(p.images[0])}">` : symbol(p)}<span>#${p.id}</span></div><div class="body"><h3>${e(p.name)}</h3><div class="meta">${p.group?icon("layers")+" "+e(p.group):p.digital?icon("package")+" Dịch vụ số":icon("layers")+" Tài khoản"}</div>${stockLine(p)}${p.stock?'<div class="line price">'+money(p.price)+'<b>'+icon("shopping-cart")+'</b></div>':""}</div></a>${editing()?btn("moveItem:"+p.id,"Di chuyển","move-goods","arrow-right"):""}${btn("like:" + p.id, '<span class="sr">Yêu thích</span>', "heart " + (likes.includes(p.id) ? "liked" : ""), "heart")}</article>`;
}
function list() {
  let home=page==="home", f=home?{}:filters, q=home?"":query.toLowerCase();
  const available=cats();
  if(!home&&cat&&!available.some(t=>t.id===cat)){cat="";pg=1}
  if(!home&&f.group&&!available.find(t=>t.id===cat)?.groups?.includes(f.group)){delete f.group;pg=1}
  const selectedCat=available.find(c=>c.id===cat);
  const hasBranches=!!(selectedCat?.groups?.length||selectedCat?.links?.some(id=>available.some(t=>t.id===id)));
  if(!home&&!selectedCat&&!query&&!f.all&&!f.fav&&(roots().length||editing()))return '<section class="shop-step">'+shelves(true)+'</section>';
  const intro=!home&&selectedCat?aisle(selectedCat,f,hasBranches):"";
  if(intro&&hasBranches&&!f.group&&!f.direct)return intro;
  let arr = products().filter(
    (p) =>
      (home || !cat || p.cat===cat) && (home||!f.direct||!p.group) &&
      (home || !cat || !f.group || p.group===f.group) &&
      (!home || p.status === "sale") &&
      (!f.fav || likes.includes(p.id)) &&
      (!f.min || p.price >= +f.min) &&
      (!f.max || p.price <= +f.max) &&
      (!f.level || p.level >= +f.level) &&
      (!f.sea || p.sea == f.sea) &&
      (!f.status || f.status === (p.stock?p.status:"sold")) &&
      ["fruit", "race"].every(
        (k) => !f[k] || (p[k]||"").toLowerCase().includes(f[k].toLowerCase()),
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
  if(!home)pg=Math.max(1,Math.min(pg,Math.ceil(arr.length/12)));
  const featured = arr.filter((p) => p.featured),
    rows = home
      ? (featured.length && !f.sort ? featured : arr).slice(0, 4)
      : arr.slice((pg - 1) * 12, pg * 12);
  const heading = (label, i, link) =>
    `<div class="line heading"><h2>${icon(i)}${label}</h2>${link ? btn("allGoods","Xem tất cả","","chevron-right") : ""}</div>`;
  return (
    (home?heading(featured.length?"Nổi bật":"Mới lên kệ","flame",true):intro||
      '<section class="shop-step"><nav class="shop-trail">'+btn("cat:","Danh mục","","layout-grid")+icon("chevron-right")+'<b>'+(f.fav?"Yêu thích":query?"Kết quả tìm kiếm":"Tất cả sản phẩm")+'</b></nav><div class="line heading"><h2>Cửa hàng</h2>'+btn("filter","Bộ lọc","","sliders-horizontal")+'</div>'+(!roots().length&&editing()?btn("category","Tạo danh mục","primary","plus"):"")+'</section>')+
    (!home && query ? btn("clear", e(query), "", "x") : "") +
    (!home&&selectedCat&&!rows.length&&!products().some(p=>p.cat===cat&&(f.group?p.group===f.group:!f.direct||!p.group))?empty("Mảng này chưa có sản phẩm."):rows.length
      ? `<div class="grid">${rows.map(card).join("")}</div>`
      : home || !products().length ? '<div class="stock-empty">'+icon("package")+'<div><b>Chưa có hàng đang bán</b><p>Nhắn cho shop nếu bạn cần hỗ trợ.</p></div>'+btn("chat","Liên hệ shop","","headphones")+'</div>' : (f.fav&&!likes.length?empty("Bạn chưa lưu sản phẩm nào. "+btn("allGoods","Xem sản phẩm")):empty("Chưa có sản phẩm phù hợp. " + btn("resetListing", "Đặt lại bộ lọc")))) +
    (!home && arr.length > 12
      ? `<div class="row pages">${Array.from({ length: Math.ceil(arr.length / 12) }, (_, i) => btn("page:" + i, i + 1, i + 1 === pg ? "chosen" : "")).join("")}</div>`
      : "") +
    (home && arr.length > rows.length ? '<div class="all-stock">'+btn("allGoods","Xem tất cả sản phẩm","","chevron-right")+'</div>' : "")
  );
}
function help() {
  return `<section class="panel stack"><h2>${icon("book-open")} Hướng dẫn & hỗ trợ</h2>
 <details open><summary>Mua tài khoản như thế nào?</summary><p>${e(s.settings.guide || "Đăng nhập, chọn tài khoản còn bán và kiểm tra điều kiện bàn giao. Xác nhận mua bằng số dư ví, sau đó mở Đơn mua để nhận tài khoản.")}</p></details>
 <details><summary>Dùng mã giảm giá như thế nào?</summary><p>Nhập mã ở Cài đặt để lưu hoặc tại bước xác nhận mua. Nhấn Áp dụng và kiểm tra số tiền cần thanh toán. Mỗi đơn dùng một mã, mỗi tài khoản dùng mỗi mã một lần, kể cả khi hoàn đơn.</p></details>
 <details><summary>Nạp tiền vào ví</summary><p>Chọn mức có sẵn hoặc nhập từ 2.000đ, sau đó bấm Tạo mã QR. Kiểm tra người nhận, số tiền và toàn bộ nội dung chuyển khoản trước khi xác nhận ở ứng dụng ngân hàng. Mỗi lệnh chỉ dùng một lần.</p></details>
 <details><summary>Đã chuyển tiền nhưng chưa thấy số dư?</summary><p>Mở lịch sử nạp, chọn lệnh và yêu cầu kiểm tra. Ví cập nhật sau khi máy chủ xác nhận giao dịch. Giữ biên lai và mã lệnh, tránh chuyển lại.</p></details>
 <details><summary>Chính sách và bảo hành</summary><p>${e(s.settings.policy || "Chính sách chung chưa được cập nhật. Xem điều kiện trên từng sản phẩm trước khi mua.")}</p></details>
 <div class="line">${s.settings.contact?e(s.settings.contact):""}${btn("chat","Nhắn cho shop","","headphones")}</div></section>`;
}
function details(p) {
  if (!p) return empty("Không tìm thấy sản phẩm.");
  return `<nav class="shop-trail">${btn("cat:","Danh mục","","layout-grid")}${icon("chevron-right")}${btn("cat:"+p.cat,e(cats().find(c=>c.id===p.cat)?.name||"Cửa hàng"))}${p.group?icon("chevron-right")+btn("origin:"+p.id,e(p.group)):""}${icon("chevron-right")}<b>#${e(p.id)}</b></nav><section class="split panel"><div>${p.images.length ? `<img class="big" src="${e(p.images[0])}" alt="${e(p.name)}">` : '<div class="no-photo">' + symbol(p) + "<p>Chưa có ảnh sản phẩm</p></div>"}<div class="row">${p.images.map((x, i) => btn("photo:" + i, `<img src="${e(x)}" alt="Ảnh ${i + 1}">`, "thumb")).join("")}</div></div>
 <div class="stack"><h2>${e(p.name)}</h2><strong class="price">${money(p.price)}</strong>${stockLine(p)}${editOwn(p)?'<div class="row">'+((p.capacity||p.mine&&(p.batch||p.status!=="sold"))?btn("stock:"+p.id,"Chỉnh tồn kho","","package"):"")+(p.status!=="sold"||p.batch?btn("item:"+p.id,"Sửa sản phẩm","","pencil"):"")+"</div>":""}${p.seller?btn("member:"+p.seller.code,"Người bán · "+e(p.seller.name),"seller-button","mail"):""}<div class="pair">${Object.entries(p.digital?{"Loại":"Dịch vụ số"}:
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
   )}</div><p>${e(p.description)}</p><p>Bàn giao và bảo hành · ${e(p.warranty || "Chưa có thông tin.")}</p>${!p.stock || p.status!=="sale" ? "" : btn("buy:" + p.id, "Mua ngay", "primary", "shopping-cart")}</div></section>`;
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
  <label class="custom-amount">Hoặc nhập số tiền (đ)<input name="amount" inputmode="numeric" type="text" pattern="[0-9]+" required maxlength="13" autocomplete="off" placeholder="Từ 2.000đ" value="${e(amountDraft)}" aria-describedby="amount-note"></label>
  <small id="amount-note">Từ 2.000đ đến ${money(s.settings.max)}</small><div class="line"><small>Số tiền đã chọn</small><strong id="selected-amount">—</strong></div>
  <button class="primary" type="submit" disabled>${icon("qr-code")} Tạo mã QR</button></form>
  ${!s.settings.ready?"<p>Tạm thời chưa thể nạp tiền.</p>":""}</section>
  <section class="panel stack"><div class="line"><h3>Giao dịch đang chờ</h3>${btn("sync", '<span class="sr">Cập nhật ví</span>', "square", "refresh-cw")}</div>${active.map(depositRow).join("") || empty("Bạn chưa có lệnh chờ.")}${btn("tab:deposits", "Lịch sử nạp", "", "history")}</section></div>`;
}
function updateAmount(){
  const field=$('[data-op=deposit] [name=amount]');
  if(!field)return;
  amountDraft=field.value;
  const n=Number(amountDraft), valid=/^\d+$/.test(amountDraft)&&Number.isSafeInteger(n)&&n>=2000&&n<=s.settings.max;
  $("#selected-amount").textContent=Number.isSafeInteger(n)&&n>0?money(n):"—";
  document.querySelectorAll(".denomination").forEach(el=>{
    const chosen=el.dataset.act==="amount:"+n;
    el.classList.toggle("selected",chosen);
    el.setAttribute("aria-pressed",String(chosen));
  });
  field.setAttribute("aria-invalid",String(!!amountDraft&&!valid));
  $("#amount-note").classList.toggle("amount-error",!!amountDraft&&!valid);
  $('[data-op=deposit] [type=submit]').disabled=!valid||!s.settings.ready;
}
document.addEventListener("input",ev=>{
  if(ev.target.matches('[data-op=deposit] [name=amount]')){
    const value=ev.target.value.trim();
    if(/^\d{1,3}([., ]\d{3})+$/.test(value))ev.target.value=value.replace(/[., ]/g,"");
    updateAmount();
  }
});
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
let orderKind="all";
function history() {
  let data = s[tab].filter((x) => x.uid === me.uid);
  const total=data.length;
  if(tab==="orders" && orderKind!=="all")data=data.filter(o=>orderKind==="digital"?o.digital:!o.digital);
  return (
    `<h2>Lịch sử của bạn</h2><div class="chips tabs">${Object.entries({
      orders: "Đơn mua",
      deposits: "Lịch sử nạp",
      ledger: "Số dư",
      audit: "Hoạt động",
    })
      .map(([k, t]) => btn("tab:" + k, t, k === tab ? "chosen" : ""))
      .join("")}</div><section class="panel stack">` +
    (tab==="orders"?'<div class="line"><strong>'+total+' đơn hàng</strong><div class="chips">'+[["all","Tất cả"],["account","Tài khoản"],["digital","Dịch vụ số"]].map(([key,title])=>btn("order-kind:"+key,title,key===orderKind?"chosen":"")).join("")+'</div></div>':"") +
    (data
      .map((x) => {
        if (tab === "deposits") return depositRow(x);
        if (tab === "orders")
          return `<div class="line record order-row"><span><b>${e(x.name)}</b> · ${money(x.price)}${x.discount?'<small>'+e(x.coupon)+' · Đã giảm '+money(x.discount)+'</small>':""}<small data-copyable>Đơn ${e(x.id)}${x.sku?" · Mã hàng "+e(x.sku):""}</small><small>${date(x.at)} · ${status[x.status]}${x.status==="paid"&&x.progress?" · "+e(x.progress)+" · "+date(x.progressAt):""} ${e(x.reason?api.friendly(x.reason):"")}</small></span>${x.status==="paid"?'<div class="row">'+btn("delivery:"+x.id,"Xem nội dung","primary")+btn("download:"+x.id,"Tải TXT","","download")+btn("letter:"+x.id,"Liên hệ","","mail")+'</div>':""}</div>`;
        return `<div class="record"><span>${e(labels[x.type || x.op] || x.op)} · ${e(x.ref || x.id)}<small>${date(x.at)} ${e(x.note && !/payos|firebase/i.test(x.note) ? x.note : "")} ${x.result === "error" ? "Không thành công" : ""}</small></span>${tab === "ledger" ? `<span>${money(x.delta)}<small>${money(x.before)} → ${money(x.after)}</small></span>` : ""}</div>`;
      })
      .join("") || empty()) +
    "</section>"
  );
}
function profile(){return hub.profile();}
function kit() {
  return {
    s,
    locationInShop:page==="shop"&&cat?{cat,group:filters.group||""}:null,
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
    copy,
    toast,
    api,
    change,
    set,
    render,
    $,
    demo,
  };
}
function render() {
  api.endWidget();
  clearTimeout(paymentTimer);
  const generation=++paymentGeneration;
  if(page==="reset" && current()[0]!=="reset")leaveRecovery();
  [page, selected] = current();
  document.body.classList.toggle("payment-mode",page === "payment" && !!me);
  document.title =
    (routes[page]?.[1] || (page === "item" ? "Chi tiết tài khoản" : "404")) +
    " · Noxeras Shop";
  const strip=$(".chips.tabs")?.scrollLeft||0;
  header();
  document.body.classList.toggle("auth-mode",!me&&["login","register","reset"].includes(page));
  let body;
  if (s.loading && page!=="home" && !(!restoring&&authRoutes.includes(page))) body=waitBlock;
  else if(s.offline && !["home","shop","news","help","sitemap"].includes(page)) body=empty("Kết nối tạm gián đoạn. "+btn("retry","Thử lại"));
  else if (!me && accountRoutes.includes(page))
    body = empty(
      "Đăng nhập để tiếp tục. " + btn("login", "Đăng nhập", "primary"),
    );
  else
    switch (page) {
      case "home":
        body = hero() + (s.loading?waitBlock:shelves()+list()+news(2));
        break;
      case "preferences":
        body=settingsPage(kit(),!document.body.classList.contains("still"));
        break;
      case "notifications":
        body=hub.inbox();
        break;
      case "promos":
        body=promotionList(kit());
        break;
      case "sitemap":
        body = sitemap(kit());
        break;
      case "news":
        body = news();
        break;
      case "reset":
        mode=page;
        body=recovery(kit(),brand);
        break;
      case "login":
      case "register":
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
  const previousScene=$(".hero .scene"),previousHero=$(".hero");
  $("main").innerHTML =
    (s.offline ? "<p role=status>Đang chuẩn bị cửa hàng. Đăng nhập và nạp tiền tạm đóng.</p>" : "") +
    (s.settings.maintenance ? "<p>Shop đang bảo trì.</p>" : "") +
    body +
    (demo ? '<div class="demo">Demo · ' + e(me?.name) + "</div>" : "");
  enhance($("main"));
  animateBranches($(".shop-branches"));
  if(previousScene&&$(".hero .scene")){
    const fresh=$(".hero");
    if(previousHero.querySelector(".hero-content").innerHTML===fresh.querySelector(".hero-content").innerHTML)fresh.replaceWith(previousHero);
    else fresh.querySelector(".scene").replaceWith(previousScene);
  }
  document
    .querySelectorAll('a[href^="#"]')
    .forEach((a) =>
      a.setAttribute("href", url(a.getAttribute("href").slice(1))),
    );
  for(const box of document.querySelectorAll("main :is(.hero,.panel,.card,.stock-empty,.account-group,.identity-card)")){
    if(!box.querySelector(":scope > .frost-bank"))
      box.insertAdjacentHTML("beforeend",'<span class="frost-bank" aria-hidden="true"><i></i><i></i><i></i></span>');
  }
  for (const image of document.querySelectorAll(".cover img")) {
    if (!image.complete) {const cover=image.closest(".cover");cover.dataset.loading="true";const ready=()=>delete cover.dataset.loading;image.addEventListener("load",ready,{once:true});image.addEventListener("error",ready,{once:true});}
  }
  if(page==="dev"&&$(".chips.tabs")){
    const nav=$(".chips.tabs");nav.scrollLeft=strip;
    const target=nav.querySelector(".chosen");
    if(target){
      const a=target.getBoundingClientRect(),b=nav.getBoundingClientRect();
      if(a.right>b.right)nav.scrollLeft+=a.right-b.right+5;
      if(a.left<b.left)nav.scrollLeft-=b.left-a.left+5;
    }
  }
  if(!s.loading){hub.sync();decorate(kit(),page);}
  if(page==="wallet" && me)updateAmount();
  support.update();
  winter().catch(()=>{});
  if (page === "payment" && me && !s.offline) watchPayment(generation,s.deposits.find(d=>d.id===selected && d.uid===me.uid));
  if(page==="reset" && !s.loading)checkLink(api,render);
  if (authRoutes.includes(page) && $("#captcha") && !s.offline && !demo && (!me||page==="reset"))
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
window.history.scrollRestoration="manual";
function remember(){
  window.history.replaceState({y:window.scrollY,filters,cat,pg,query,tab,slide},"");
}
function go(id,replace=false) {
  if(!Object.hasOwn(routes,id)&&!id.startsWith("item/")&&!id.startsWith("payment/"))return;
  const different=url(id)!==location.pathname+location.search||!!location.hash;
  if(different&&!replace)remember();
  ++navigation;
  close();
  support.hide();
  if(!authRoutes.includes(id))afterLogin="";
  if(id==="home")clear();
  if(different)window.history[replace?"replaceState":"pushState"]({}, "", url(id));
  render();
  window.scrollTo(0, 0);
  if(id==="notifications"&&!s.loading)hub.checkBell();
}
window.onpopstate = (ev) => {
  if(dialog.open && modalPath && picking()){
    if(location.href!==modalPath)window.history.pushState({}, "",modalPath);
    releaseFiles();return;
  }
  const epoch=++navigation;
  close();
  support.hide();
  afterLogin="";
  const view=ev.state||{};
  filters=view.filters||{};cat=view.cat||"";pg=view.pg||1;
  query=view.query||"";tab=view.tab||"orders";slide=view.slide||0;
  render();
  requestAnimationFrame(()=>{if(epoch===navigation) window.scrollTo(0,view.y||0);});
};
function clear() {
  filters = {};
  cat = query = "";
  pg = 1;
}
window.onoffline = () => toast("Mất kết nối mạng.");
window.ononline = () => toast("Đã có kết nối.");
function err(ex) {
  if(ex.stale)return;
  if (ex.expired) {
    close();
    location.reload();
    return;
  }
  toast(api.friendly(ex.message || "Không thể thực hiện thao tác."));
}
async function change(op, b = {}) {
  const epoch=navigation;
  let { result, state } = await api.api(op, { key: crypto.randomUUID(), ...b });
  if(op==="moveItem"){
    const saved=state?.items?.find(p=>p.id===b.id);
    if(!saved||saved.cat!==b.cat||(saved.group||"")!==b.group)throw Error("Chưa xác nhận được vị trí mới. Tải lại Shop để kiểm tra.");
  }
  set(state);
  if(epoch===navigation&&op==="moveItem"){
    const moved=products().find(p=>p.id===b.id);
    if(moved){
      const dst=cats().find(t=>t.id===b.cat);
      const scope=b.group?{group:b.group}:dst?.groups?.length||dst?.links?.length?{direct:true}:{};
      const index=products().filter(t=>t.cat===b.cat&&(t.group||"")===b.group).sort((a,b)=>b.created-a.created).findIndex(t=>t.id===b.id);
      browse(b.cat,scope,Math.floor(index/12)+1);
      const card=[...document.querySelectorAll(".card[data-product]")].find(el=>el.dataset.product===b.id);
      if(card){card.classList.add("just-moved");card.scrollIntoView({block:"center"});}
      return result;
    }
  }
  if(epoch===navigation&&page==="shop"&&op==="item"&&cats().some(c=>c.id===b.cat)){
    clear();cat=b.cat;
    if(b.group)filters.group=b.group;
    else if(cats().some(c=>c.id===cat&&(c.links?.length||c.groups?.length)))filters.direct=true;
    remember();
  }
  if(epoch===navigation&&op==="branch"&&page==="shop"&&(!b.previous||filters.group===b.previous)&&cat===b.id&&!b.child){
    delete filters.group;pg=1;
    const dst=s.categories.find(c=>c.id===b.target);
    if(!b.remove&&dst&&!dst.hidden){
      cat=dst.id;
      const renamed=dst.groups?.[b.position-1];
      if(renamed)filters.group=renamed;
    }
  }
  if(epoch!==navigation){
    if(page==="wallet"||page==="orders"||page==="profile")render();else{header();hub.sync();}
    toast(op==="deposit"?"Mã đã tạo. Mở Nạp tiền để xem.":op==="buy"?"Đã mua thành công. Xem trong Đơn mua.":"Đã lưu thay đổi.");
    throw Object.assign(Error(),{stale:true});
  }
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
  const epoch=navigation;
  const data = await api.authenticate(mode, b);
  if(epoch!==navigation){
    if(data){set(data);render();}
    toast(data?"Đăng nhập thành công.":"Hãy kiểm tra email để tiếp tục.");
    return;
  }
  if (data) {
    set(data);
    close();
    go(afterLogin || "home",true);

    afterLogin = "";
    toast("Đăng nhập thành công.");
  } else if(mode==="reset"){
    sent(b.email);render();window.scrollTo(0,0);
  } else {
    close();
    go("login");
    toast("Hãy kiểm tra email để tiếp tục.");
  }
}
function downloadOrder(order,content){
  const lines=["Noxeras · "+order.id,order.sku||"",date(order.at),order.name+" · "+money(order.price),"",content||""];
  const file=new Blob(["\uFEFF",lines.join("\r\n")],{type:"text/plain;charset=utf-8"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(file);link.download=order.id+".txt";
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
async function click(el) {
  const epoch=navigation;
  let [a, v] = el.dataset.act.split(":"),
    p = s.items.find((x) => x.id === v);
  switch (a) {
    case "player":return player(kit());
    case "publish":return announce(kit());
    case "studio":return studio(kit());
    case "edit-cover":return hub.edit("cover");
    case "edit-avatar":return hub.edit("avatar");
    case "edit-profile":return modal("Chỉnh sửa hồ sơ",form("rename",input("name","Tên hiển thị",me.name,"required maxlength=60"),"Lưu tên")+'<div class="stack profile-options">'+btn("edit-avatar","Ảnh đại diện","","camera")+btn("edit-cover","Ảnh bìa","","image")+btn("connections","Giới thiệu và liên kết","","user")+"</div>");
    case "catpic":
    case "itempic":{
      const isCat=a==="catpic",row=isCat?s.categories.find(c=>c.id===v):p;
      const previous=(isCat?row.image:row.images[0])||"";
      modal("Chỉnh ảnh",'<div class="stack"><b>'+e(row.name)+'</b>'+(previous?'<img class="shot-preview" alt="" src="'+e(previous)+'">':"")+(previous.startsWith("/media/")?'<button id="reframe">Căn lại ảnh hiện tại</button>':"")+'<input type=file hidden id="replacement" accept="image/jpeg,image/gif,image/webp,image/png"><button class="primary" id="replace-shot">Chọn ảnh từ máy</button></div>');
      const field=$("#replacement");
      const save=async file=>{
        const photo=await adjust(file);
        if(!photo||!field.isConnected)return;
        const {url}=await api.api("upload",photo);
        if(field.isConnected)await change("editPhoto",{kind:isCat?"category":"item",id:v,image:url,previous});
      };
      $("#replace-shot").onclick=()=>field.click();
      field.onchange=()=>{const file=field.files[0];field.value="";if(file)run(()=>save(file),$("#replace-shot"))};
      const reframe=$("#reframe");
      if(reframe)reframe.onclick=()=>run(async()=>save(await (await fetch(previous)).blob()),reframe);
      return;
    }
    case "notifications":return go("notifications");
    case "notice-toggle":{
      const flag=localStorage.getItem("nx:notices")==="off";
      localStorage.setItem("nx:notices",flag?"on":"off");
      el.setAttribute("aria-checked",String(flag));hub.sync();return;
    }
    case "forget-promo":await change("savePromo",{code:""});return toast("Đã gỡ mã.");
    case "promo-edit":return editPromotion(kit(),v);
    case "promo-toggle":{
      if(!s.admin)return;
      const c=s.promos.find(x=>x.code===v);
      if(c){await change("promo",{...c,enabled:!c.enabled});toast(c.enabled?"Đã tạm dừng mã.":"Đã bật lại mã.");}
      return;
    }
    case "clear-coupon":{
      const field=$("#checkout input[name=code]");
      field.value="";field.oninput();field.focus();return;
    }
    case "notice-filter":return hub.filter(v);
    case "read-all": return hub.readAll();
    case "store-edit":return toggleStoreTools();
    case "dashboard": return hub.panel(true,editing());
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
      if(v==="shop")return browse();
      if(v==="orders")tab="orders";
      return go(v);
    case "snow":
      toggleSnow();
      el.setAttribute("aria-checked",String(!document.body.classList.contains("still")));
      el.title = controlLabel();
      el.setAttribute("aria-label", el.title);
      break;
    case "slide":
      slide = +v;
      const currentHero=$(".hero"),next=document.createElement("template");
      next.innerHTML=hero();
      currentHero.querySelector(".hero-content").replaceWith(next.content.querySelector(".hero-content"));
      currentHero.querySelector(".dots").replaceWith(next.content.querySelector(".dots"));
      winter().catch(()=>{});
      break;
    case "copy":
      await navigator.clipboard.writeText(el.dataset.value);
      toast("Đã sao chép.");
      break;
    case "photo":
      $(".big").src = el.querySelector("img").src;
      break;
    case "origin":if(p)return browse(p.cat,p.group?{group:p.group}:{});return;
    case "allGoods":return browse("",{all:true});
    case "directGoods":return browse(cat,{direct:true});
    case "resetListing":return browse(cat,{group:filters.group,direct:filters.direct,all:!cat&&!filters.fav,fav:filters.fav});
    case "shelf":
    case "cat":return browse(v);
    case "group":{
      const group=cats().find(c=>c.id===cat)?.groups?.[Number(v)-1];
      return browse(cat,group?{group}:{});
    }
    case "page":
      pg = Number(v) + 1;
      render();
      scrollTo(0, 0);
      break;
    case "clear":return browse();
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
                ["sold", "Hết hàng"],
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
      return browse(cat,{group:filters.group,direct:filters.direct,all:filters.all,fav:filters.fav},1,query);
    case "like":
      likes = likes.includes(v) ? likes.filter((x) => x !== v) : [...likes, v];
      localStorage.setItem(
        "fav-" + (me?.uid || "guest"),
        JSON.stringify(likes),
      );
      render();
      break;
    case "fav":return browse("",{fav:true});
    case "menu":return drawer();
    case "retry":location.reload();return;
    case "connections":return editLinks(kit());
    case "member":
    case "letter": {
      if(!me)return login("login");
      const order=a==="letter"?s.orders.find(o=>o.id===v&&o.uid===me.uid):null;
      const code=order?order.seller?.code:v;
      if(!code){close();support.show();return;}
      const person=await api.api("member",{code});
      if(epoch===navigation)contact(kit(),person,order,support);
      return;
    }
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
    case "reset-again":leaveRecovery();render();return;
    case "retry-link":retryLink();render();return;
    case "password":
      modal("Đổi mật khẩu",form("password",passwordFields(kit(),true),"Lưu mật khẩu mới"));
      break;
    case "logout":
      await api.api("logout");
      
      location.replace("/noel");
      break;
    case "amount":
      $("[name=amount]").value=v;
      updateAmount();
      break;
    case "order-kind":orderKind=v;render();return;
    case "tab":
      tab = v;
      go("orders");
      break;
    case "review":
      await change("review", { id: v });
      toast("Đã gửi yêu cầu. Ví chỉ được cộng sau khi xác nhận.");
      break;
    case "sync":
      if (!demo && me) {
        const eligible=s.deposits.filter(d=>d.uid===me.uid && d.link && ["pending","review"].includes(d.status)).slice(0,3);
        await Promise.allSettled(eligible.map(d=>api.api("payment-status",{id:d.id})));
      }
      {const data=await api.api("state");if(epoch!==navigation)return;set(data);}
      render();
      toast("Đã cập nhật ví.");
      break;
    case "refresh":
      {const data=await api.api("state");if(epoch!==navigation)return;set(data);}
      render();
      break;
    case "detail": {
      const d=s.deposits.find(x=>x.id===v);
      if(d?.uid===me.uid) go("payment/"+d.id);
      else if(d) depositDetail(d);
      break;
    }
    case "checkpay": {
      const data=await api.api("payment-status",{id:v});
      if(epoch!==navigation)return;
      set(data);
      render();
      const d=s.deposits.find(x=>x.id===v);
      toast(d?.status==="approved"?"Thanh toán đã được cộng vào ví.":"Chưa xác nhận thanh toán thành công. Không chuyển thêm tiền.");
      break;
    }
    case "buy":
      if (!me) return login("login");
      return startPurchase(kit(),p);
    case "confirm": {
      const request=confirmData($("#checkout"),v);
      const r=await change("buy",request);
      orderKind="all";tab="orders";
      go("orders",true);
      toast("Đã tạo đơn "+r.id);
      break;
    }
    case "inventory":{
      const [id,n]=v.split(".");
      const {result:r}=await api.api("inventory",{id,index:Number(n||0)});
      if(epoch!==navigation||document.hidden)return;
      modal("Kho riêng · "+(r.index+1)+"/"+r.count,'<pre class="delivered">'+e(r.content||[r.username,r.password].join("\n"))+'</pre><div class="row">'+(r.index?btn("inventory:"+id+"."+(r.index-1),"Trước"):"")+(r.index+1<r.count?btn("inventory:"+id+"."+(r.index+1),"Tiếp"):"")+'</div>');
      return;
    }
    case "download":
    case "delivery": {
      const o=s.orders.find(x=>x.id===v)||(s.soldByMe||[]).find(x=>x.id===v);
      if(!o || (o.uid!==me.uid&&!o.mine))return;
      const {result:r}=await api.api("delivery",{id:v});
      if(epoch!==navigation||document.hidden)return;
      if(a==="download")return downloadOrder(o,r.content);
      const info='<small data-copyable>'+e(o.name)+' · '+date(o.at)+(o.sku?' · '+e(o.sku):'')+'</small>';
      modal(
        "Bàn giao · " + e(v),
        info+(r.content?`<div class="stack"><b>Nội dung bàn giao</b><pre class="delivered">${e(r.content)}</pre>${r.note?'<b>Yêu cầu khi mua</b><pre class="delivered">'+e(r.note)+'</pre>':""}${btn("download:"+v,"Tải nội dung (.txt)","","download")}</div>`:`<div class="stack">${btn("download:"+v,"Tải biên nhận (.txt)")}<div class="line" data-copyable>${e(r.username)} ${copy(r.username)}</div><div class="row"><input type="password" id="secret" aria-label="Mật khẩu" readonly value="${e(r.password)}">${btn("show", "Hiện")}${copy(r.password)}</div></div>`),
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
    case "search":return browse("",{},1,b.q.trim().replace(/^#/,""));
    case "filter":return browse(cat,{...b,group:filters.group,direct:filters.direct,all:filters.all,fav:filters.fav},1,query);
    case "studio":return studioSubmit(kit(),f,b);
    case "applyPromo":return applyPromo(f.closest("#checkout"));
    case "savePromo":
      await change("savePromo",{code:b.code.trim()});toast("Đã lưu mã cho lần mua tiếp theo.");return;
    case "promo":
      if(!s.admin)throw Error("Chỉ DEV được quản lý mã.");
      await change("promo",promotionData(b));toast("Đã lưu mã giảm giá.");return;
    case "auth":
      if (!demo) await authorize(b);
      break;
    case "finish-reset":
    case "password":
      if(b.password!==b.confirm)throw Error("Hai mật khẩu chưa khớp.");
      if(op==="finish-reset")return finishReset(api,b,()=>{
        if(me && !localStorage.getItem("nx-signed")){location.replace("/noel/login");return;}
        render();
      });
      if(b.old===b.password)throw Error("Chọn mật khẩu khác mật khẩu hiện tại.");
      await api.password(b);
      
      close();
      location.replace("/noel");
      break;
    case "deposit": {
      let amount = Number(b.amount);
      if (
        !Number.isSafeInteger(amount) ||
        amount < 2000 || !/^\d+$/.test(b.amount) ||
        amount > s.settings.max
      )
        throw Error("Số tiền không hợp lệ.");
      if (f.dataset.amount !== String(amount)) {
        b.key = f.dataset.key = crypto.randomUUID();
        f.dataset.amount = String(amount);
      }
      let r = await change(op, { amount, key: b.key });
      amountDraft="";
      go("payment/" + r.id);
      break;
    }
    case "connections":{
      await change("profile",{name:me.name,social:{...b,private:b.private==="on"}});
      toast("Đã lưu hồ sơ liên hệ.");return;
    }
    case "rename":await change("profile",{name:b.name});return toast("Đã lưu tên.");
    case "profile":
      await change(op,{name:me.name,...profileChanges(f)});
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
  if (e.key === "nx-signed" && !e.newValue) {location.reload();}
});
window.addEventListener("pagehide", () => {
  if ($("#secret")||$(".delivered")) close();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && ($("#secret")||$(".delivered"))) close();
});
setInterval(() => {
  if (!demo && me && !document.hidden) api.api("ping").catch(() => {});
}, 45000);
document.addEventListener("contextmenu",ev=>{
  if(ev.pointerType!=="touch" && !matchMedia("(hover:none) and (pointer:coarse)").matches)return;
  if(ev.target.closest("input,textarea,select,[contenteditable=true],audio,video,#vietqr,[download],.support-picture,.big,.support-text,.notice-row span,[data-copyable]"))return;
  if(ev.target.closest("header,footer,.drawer,.logo,nav,.hero,.cover,.portrait,.chips,.tabs,button,summary,.card>a,.profile-cover"))ev.preventDefault();
});
document.addEventListener("pointerdown",ev=>{
  if(ev.isPrimary&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!document.body.classList.contains("still")){
    const ring=document.createElement("i");ring.className="touch-ring";
    ring.style.left=ev.clientX+"px";ring.style.top=ev.clientY+"px";
    (ev.target.closest("dialog")||document.body).append(ring);setTimeout(()=>ring.remove(),480);
  }
  const control=ev.target.closest("button:not(:disabled),a[href],summary");
  if(control?.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!document.body.classList.contains("still")){
    control.animate([{scale:"1"},{scale:".964",opacity:.83},{scale:"1"}],{duration:205,easing:"ease-out"});
  }
},{passive:true});
document.onclick = (ev) => {
  let link = ev.target.closest("a[href]");
  if (
    link &&
    !ev.metaKey &&
    !ev.ctrlKey &&
    link.origin === location.origin &&
    !link.download
  ) {
    const id = link.hash?link.hash.slice(1):Object.keys(routes).find((k) => url(k) === link.pathname);
    if (id) {
      ev.preventDefault();
      if(id==="shop"&&!new URL(link.href).searchParams.get("acc"))return browse();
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
  if(!el||el.disabled)return;
  if(pending && /^(?:go:|menu$|close$|notifications$|snow$)/.test(el.dataset.act))click(el).catch(err);
  else run(() => click(el), el);
};
let warningShown=false;
document.addEventListener("invalid",ev=>{
  if(!ev.target.closest("main,dialog,header"))return;
  ev.preventDefault();
  if(warningShown)return;
  warningShown=true;queueMicrotask(()=>warningShown=false);
  const field=ev.target;
  (field.hidden?field.nextElementSibling:field)?.focus();
  toast(field.validity.valueMissing?"Vui lòng điền đủ thông tin.":field.validationMessage);
},true);
document.onsubmit = (ev) => {
  ev.preventDefault();
  run(() => submit(ev.target), ev.submitter);
};
try {
  set({loading:true,settings:{},users:[],posts:[],items:[],categories:[],ledger:[],deposits:[],orders:[],audit:[]});
  document.body.classList.add("hydrating");
  render();
  document.body.classList.remove("starting");
  const {data,error}=await startup;
  if(error)throw error;
  if(s.loading){
    const keepAuth=authRoutes.includes(page)&&$("#captcha")&&!data.me&&!data.offline;
    const opened=dialog.classList.contains("drawer"),search=$("header .search input");
    const typed=search?.value, focus=document.activeElement===search;
    set(data);
    if(keepAuth)hub.sync();
    else {
      render();
      if(opened)drawer();
      const field=$("header .search input");
      if(field&&typed!=null){field.value=typed;if(focus)field.focus();}
    }
  }

} catch (ex) {
  $("main").innerHTML = empty(
    'Cửa hàng tạm thời chưa sẵn sàng. Vui lòng chưa chuyển tiền. <a href="/noel">Thử lại</a> · <a href="/">Về trang chính</a>',
  );
  err(ex);
} finally {
  document.body.classList.remove("starting","hydrating");
  setTimeout(()=>$("#intro")?.remove(),450);
}
