import {framing,editor} from "./framing.js";
export function makeHub({
  get,
  api,
  modal,
  close,
  go,
  btn,
  e,
  icon,
  money,
  date,
  form,
  input,
  toast,
  err,
  labels,
}) {
  let portraitCache = "",
    portraitKey = "",
    fetching,
    poll,
    watch = 0,
    messageCache,
    checking = false;
  const $ = (s) => document.querySelector(s);
  const role = (s) =>
    s.admin
      ? '<span class="role role-dev">DEV</span>'
      : s.editor
        ? '<span class="role role-admin">ADMIN</span>'
        : "";
  const person = () => get()?.me;
  const identity = () => person()?.uid || "";
  function avatar() {
    const u = person(),
      src = u.portraitId
        ? portraitKey === u.portraitId
          ? portraitCache
          : ""
        : "";
    return (
      '<span class="portrait" data-portrait>' +
      (src
        ? '<img referrerpolicy="no-referrer" src="' + e(src) + '" alt="">'
        : u.portraitId && !portraitCache
          ? '<i class="spinner"></i>'
          : '<img src="/assets/noel/img/n.svg" alt="N">') +
      "</span>"
    );
  }
  async function loadPhoto() {
    const user = person(),
      key = user?.portraitId;
    if (!key || key === portraitKey || fetching === key) return;
    fetching = key;
    try {
      const { id, image } = await api("portrait");
      if (id !== person()?.portraitId || !image) return;
      portraitKey = id;
      portraitCache = "data:image/webp;base64," + image;
      document
        .querySelectorAll("[data-portrait]")
        .forEach((el) => (el.outerHTML = avatar()));
      positionAvatars();
    } catch {
      if (key === person()?.portraitId)
        document
          .querySelectorAll("[data-portrait]")
          .forEach((el) => (el.textContent = user.name[0]));
    } finally {
      if (fetching === key) fetching = null;
    }
  }
  function profile() {
    const s = get(),
      u = person();
    const link = (act, title, i) =>
      btn(
        act,
        "<span>" + title + "</span>" + icon("chevron-right"),
        "account-row",
        i,
      );
    const orders = s.orders.filter(
      (o) => o.uid === u.uid && o.status === "paid",
    ).length;
    return `<div class="my-page"><section class="identity-card">
      <div class="profile-cover" data-cover><button type="button" class="change-cover" data-act="edit-cover" aria-label="Đổi ảnh bìa">${icon("camera")}</button><img src="/assets/noel/img/n.svg" alt=""></div>
      <div class="identity-info"><button class="photo-action" type="button" data-act="edit-avatar" aria-label="Đổi ảnh đại diện">${avatar()}<b>${icon("camera")}</b></button>
      ${btn("edit-profile", "Chỉnh sửa", "", "pencil")}
      <h2>${e(u.name)} ${role(s)}</h2><p class="bio-text">${e(u.social?.bio)}</p>${btn("connections","Giới thiệu và liên kết","","pencil")}${btn("member:"+u.code,"Xem hồ sơ công khai","","eye")}<p>${e(u.email)}</p><small>ID: ${e(u.code)} · Tham gia ${new Date(u.joined).toLocaleDateString("vi-VN")}</small>
      <div class="profile-stats"><button data-act="go:orders"><strong>${orders}</strong>Đơn đã mua</button><button data-act="tab:deposits"><strong>${s.deposits.filter((d) => d.uid === u.uid && d.status === "approved").length}</strong>Lần nạp</button></div></div>
      </section><section class="profile-right"><div class="purse"><div><small>Số dư ví</small><strong>${money(u.balance)}</strong></div>${btn("go:wallet", "Nạp tiền", "", "plus")}</div>
      <div class="account-group">${link("go:orders", "Đơn mua và giao dịch", "shopping-bag")}${link("go:preferences","Cài đặt","settings-2")}${link("notifications", "Thông báo", "bell")}${link("fav", "Đã yêu thích", "heart")}${link("chat", "Hỗ trợ trực tuyến", "headphones")}</div>
      <div class="account-group">${s.admin || s.editor ? link("dashboard", "Bảng quản trị nhanh", "layout-dashboard") + link("go:dev", "Quản lý cửa hàng", "settings") : ""}${u.provider?.includes("password") ? link("password", "Đổi mật khẩu", "lock-keyhole") : ""}${link("logout", "Đăng xuất", "log-out")}</div>
      </section></div>`;
  }
  function edit(start){editor({u:person(),api,modal,form,input,toast,icon},start)}
  function stop() {
    watch++;
    clearTimeout(poll);
  }
  function drawBell() {
    const n =
      messageCache?.entries?.filter((x) => x.at > messageCache.readAt).length ||
      0;
    document.querySelectorAll(".notice-trigger").forEach((el) => {
      el.dataset.count=n>9?"9+":String(n);
      el.classList.toggle("has-new",n>0 && localStorage.getItem("nx:notices")!=="off");
      el.setAttribute(
        "aria-label",
        n ? "Thông báo, " + n + " chưa đọc" : "Thông báo",
      );
    });
  }
  function localFeed() {
    const s=get(), u=person();
    const entries=(s?.posts||[]).filter(p=>!p.hidden).map(p=>({kind:"post",label:p.title,at:p.at}));
    if(u){
      for(const x of s.ledger) if(x.uid===u.uid)entries.push({kind:x.type,at:x.at,amount:x.delta});
      for(const x of s.deposits) if(x.uid===u.uid&&x.status==="rejected")entries.push({kind:"rejected",at:x.resolved||x.at,amount:x.amount});
    }
    return {entries:entries.sort((a,b)=>b.at-a.at).slice(0,50),readAt:u?u.readAt||0:Number(localStorage.getItem("nx-read-posts")||0)};
  }
  let category="all",cachedSnapshot;
  function feed(){
    if(cachedSnapshot!==get()||!messageCache){
      cachedSnapshot=get();
      messageCache=localFeed();
    }
    return messageCache;
  }
  function inboxBody(){
    const data=feed(), unread=data.entries.filter(x=>x.at>data.readAt);
    const tabs=[["all","Tất cả"],["unread","Chưa đọc ("+unread.length+")"],["wallet","Giao dịch"],["news","Tin tức"]];
    const entries=category==="all"?data.entries:category==="unread"?unread:data.entries.filter(x=>(x.kind==="post")===(category==="news"));
    return '<div class="notice-tabs">'+tabs.map(([id,t])=>btn("notice-filter:"+id,t,category===id?"primary":"")).join("")+'</div>'+renderFeed({...data,entries});
  }
  function paintInbox(){
    const host=$("#notice-feed");
    if(host)host.innerHTML=inboxBody();
  }
  function inbox(){
    return '<div class="prefs"><div class="line"><h2>'+icon("bell")+'Thông báo</h2>'+btn("go:preferences",'<span class="sr">Cài đặt</span>',"square","settings-2")+'</div><section id="notice-feed" class="panel">'+inboxBody()+'</section></div>';
  }
  function filter(id){category=id;paintInbox();}
  let previousIdentity;
  function positionAvatars(){document.querySelectorAll("[data-portrait] img").forEach(img=>framing(img,person()?.avatarCrop))}
  function sync() {
    positionAvatars();
    const who = identity();
    if (previousIdentity !== who) {
      previousIdentity = who;
      messageCache = null;
      portraitCache = portraitKey = "";
    }
    feed();
    loadPhoto();
    const cover=$("[data-cover]"),id=person()?.coverId;
    if(cover&&id&&!cover.dataset.loaded){
      cover.dataset.loaded="yes";
      api("portrait",{cover:true}).then(r=>{
        if(cover.isConnected&&r.id===id){const img=cover.querySelector("img");img.src="data:image/webp;base64,"+r.image;img.className="user-cover";framing(img,person()?.coverCrop);}
      }).catch(()=>delete cover.dataset.loaded);
    }
    drawBell();

  }
  async function checkBell() {
    if (checking || document.hidden || !get()) return;
    checking = true;
    const who = identity();
    try {
      const data = who ? await api("notifications") : localFeed();
      if (who === identity()) {
        if(data.readAt < (messageCache?.readAt||0))return;
        messageCache = data;
        paintInbox();drawBell();
      }
    } catch {
    } finally {
      checking = false;
    }
  }
  setInterval(checkBell, 60000);
  function renderFeed(data) {
    const rows = data.entries
      .map((x) => {
        const dest =
          x.kind === "post"
            ? "go:news"
            : x.kind === "rejected"
              ? "tab:deposits"
              : x.kind === "buy"
                ? "go:orders"
                : "tab:ledger";
        const title =
          x.kind === "post"
            ? x.label
            : x.kind === "rejected"
              ? "Lệnh nạp bị từ chối"
              : labels[x.kind] || "Cập nhật ví";
        const details =
          (x.kind === "post"
            ? ""
            : (x.amount > 0 && x.kind !== "rejected" ? "+" : "") +
              money(x.amount) +
              " · ") + date(x.at);
        return btn(
          dest,
          "<span><strong>" +
            e(title) +
            "</strong><small>" +
            e(details) +
            "</small></span>" +
            icon("chevron-right"),
          "notice-row" + (x.at > data.readAt ? " unread" : ""),
          x.kind === "post" ? "book-open" : "wallet",
        );
      })
      .join("");
    return (
      (data.entries.some((x) => x.at > data.readAt)
        ? btn("read-all", "Đánh dấu đã đọc", "read-all", "check-check")
        : "") +
      (rows ||
        '<div class="notice-empty">' +
          icon("bell") +
          "<p>Chưa có thông báo mới.</p></div>")
    );
  }
  function panel(dash = false, editing = false) {
    const s = get();
    if (dash && !(s.admin || s.editor)) return;
    modal(
      dash ? "Quản trị nhanh" : "Thông báo",
      (dash && s.admin ? `<div class="store-tools">
        <button type="button" data-act="store-edit" role="switch" aria-checked="${editing}" aria-label="Chế độ chỉnh sửa">
          <span class="edit-emblem"><img src="/assets/noel/img/n.svg" alt="">${icon("pencil")}</span>
          <span><strong>Chế độ chỉnh sửa</strong><small>${editing?"Đang bật":"Đang tắt"} · Trang chủ và shop</small></span>
          <i aria-hidden="true"></i>
        </button>
        ${editing?'<div>'+btn("branchForm:","Thêm mảng","","plus")+btn("go:shop","Mở shop","","store")+'</div>':""}
      </div>` : "") +
      '<div id="hub-live" aria-live="polite"><div class="notice-empty"><i class="spinner"></i> Đang tải…</div></div>',
      dash,
    );
    const seq = ++watch,
      host = $("#hub-live");
    async function tick() {
      if (!host.isConnected || seq !== watch) return;
      try {
        if (!document.hidden) {
          const data = dash
            ? await api("dashboard")
            : person()
              ? await api("notifications")
              : localFeed();
          if (!host.isConnected || seq !== watch) return;
          if (dash) {
            const stats = [
              ["Đang bán", data.stock],
              ["Bài viết", data.posts],
            ];
            if (data.members != null)
              stats.push(
                ["Đang hoạt động", data.online],
                ["Thành viên", data.members],
                ["Đơn đã bán", data.sales],
                ["Nạp chờ xử lý", data.pending],
                ["Doanh thu", money(data.revenue)],
              );
            host.innerHTML =
              `<div class="live-time">${icon("activity")} Cập nhật lúc ${new Date(data.at).toLocaleTimeString("vi-VN")}</div><div class="dash-grid">${stats.map(([k, v]) => "<div><small>" + k + "</small><strong>" + e(v) + "</strong></div>").join("")}</div><div class="dash-actions">${s.admin?btn("manageRoles","Phân quyền Admin","","shield-check")+btn("go:promos","Mã giảm giá","","ticket"):""}${btn("go:dev", "Quản lý", "primary", "settings")}${btn("category","Tạo danh mục","","layers")}${btn("goods","Đăng dịch vụ","","package")}${s.admin?btn("publish","Thông báo","","bell")+btn("studio","Giao diện & nhạc","","volume-2"):""}${btn("item", "Đăng acc", "", "plus")}${s.admin?btn("post", "Viết bài", "", "pencil"):""}${btn("chat", "Hộp thư", "", "headphones")}</div>` +
              data.recent
                .map(
                  (x) =>
                    '<div class="activity-row"><span>' +
                    e(labels[x.kind] || x.kind) +
                    " · " +
                    e(x.title) +
                    "</span><small>" +
                    date(x.at) +
                    "</small></div>",
                )
                .join("");
          } else {
            messageCache = data;
            drawBell();
            host.innerHTML = renderFeed(data);
          }
        }
      } catch (ex) {
        if (seq !== watch) return;
        host.innerHTML =
          "<p>Không lấy được dữ liệu mới.</p>" +
          btn(dash ? "dashboard" : "notifications", "Thử lại");
        if (ex.expired) err(ex);
        return;
      }
      if (seq === watch && (dash || person()))
        poll = setTimeout(tick, dash ? 6000 : 15000);
    }
    tick();
  }
  async function readAll() {
    const at = Math.max(0, ...(messageCache?.entries || []).map((x) => x.at));
    if (!at) return;
    if (person()) messageCache = await api("mark-read", { at });
    else {
      localStorage.setItem("nx-read-posts", String(at));
      messageCache = localFeed();
    }
    if(person())person().readAt=messageCache.readAt;
    drawBell();paintInbox();
    if ($("#hub-live")) $("#hub-live").innerHTML = renderFeed(messageCache);
  }
  return { positionAvatars,inbox,filter,checkBell,profile, edit, panel, readAll, sync, avatar, stop };
}
