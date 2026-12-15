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
  check(p && p.status==="sale" && publicItem(s,p) && remaining(s,p)>0,"Sản phẩm không còn bán.",409);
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
function img(x, existing = []) {
  x = str(x, 1000);
  check(!x || /^\/media\/[a-f0-9-]{36}\.webp$/.test(x) || existing.includes(x),
    "Hãy chọn ảnh từ thiết bị.");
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
      name: titleCase(name || email.split("@")[0]),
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
function visibleIds(s){
  const nested=new Set(s.categories.flatMap(c=>c.links||[]));
  const index=new Map(s.categories.map(c=>[c.id,c])),visible=new Set();
  function visit(id){
    const c=index.get(id);
    if(!c||c.hidden||visible.has(id))return;
    visible.add(id);
    for(const sub of c.links||[])visit(sub);
  }
  for(const c of s.categories)if(!nested.has(c.id))visit(c.id);
  return visible;
}
function publicItem(s, p, visible=visibleIds(s)) {
  return (
    ["sale", "sold"].includes(p.status) &&
    visible.has(p.cat)
  );
}
const titleCase = text => text.trim().normalize("NFC").replace(/\s+/gu," ").replace(/[\p{L}\p{M}\d]+/gu,word=>{
  if (/^(?:vip|id|vpn|robux|pvp|npc|pve|xp|fps|afk|btc)$/i.test(word) && !/^robux$/i.test(word))return word.toUpperCase();
  if (/^gamepass$/i.test(word))return "Gamepass";
  if (/^v\d+$/i.test(word))return word.toUpperCase();
  return word.charAt(0).toLocaleUpperCase("vi-VN")+word.slice(1);
});
function staffID(s,u){
  if(!u)return "";
  if(u.uid===(process.env.ADMIN_UID?.trim()||s.ownerUid) && u.email?.toLowerCase()==="hminhgalaxy@gmail.com")return "dev";
  if(u.editor && u.adminEmail===u.email)return require("node:crypto").createHash("sha256").update("support:"+u.uid).digest("hex").slice(0,24);
  return "";
}
function publicProfile(s,u){
  if(!u)return null;
  const channel=staffID(s,u),hidden=u.social?.private===true;
  return {code:u.code,channel,name:hidden?(channel==="dev"?"Noxeras DEV":channel?"Quản trị viên "+u.code.slice(-4):"Thành viên"):titleCase(u.name || "Thành viên"),
    ...(hidden?{}:{social:u.social||{}})};
}
function roster(s) {
  const people=s.users.filter(u=>staffID(s,u)).map(u=>{
    const {channel:id,name,code}=publicProfile(s,u);
    return {id,name,code,role:id==="dev"?"DEV":"ADMIN"};
  });
  if(!people.some(x=>x.id==="dev"))people.unshift({id:"dev",name:"Noxeras DEV",role:"DEV"});
  return people.sort((a,b)=>Number(b.id==="dev")-Number(a.id==="dev"));
}
function socialData(value){
  const data={private:value.private===true,bio:str(value.bio,350)};
  const phone=str(value.zalo,30).replace(/[\s.-]/g,"").replace(/^\+?84/,"0");
  check(!phone||/^0[35789]\d{8}$/.test(phone),"Kiểm tra lại số Zalo.");
  data.zalo=phone;
  for(const name of ["facebook","tiktok","x"]){
    const handle=str(value[name],160).replace(new RegExp("^https?://(?:www[.])?"+name+"[.]com/","i"),"").replace(/^@/,"").replace(/\/$/,"");
    check(!handle||/^[A-Za-z0-9_.-]{1,64}$/.test(handle)&&!/^\.+$/.test(handle),"Hãy nhập đúng tên tài khoản "+name+".");
    data[name]=handle;
  }
  return data;
}
function remaining(s,p) {
  return Math.max(0,physical(s,p)-(p.reserved||0));
}
function physical(s,p) {
  return p.status!=="sold" && s.vault["@"+p.id] ? 1+(s.extraStock?.["@"+p.id]?.length||0):0;
}
function view(s, context = {}, now = Date.now()) {
  const { uid, admin = false } = context,
    me = s.users.find((a) => a.uid === uid);
  const { receiver, ...settings } = s.settings;
  const visible=visibleIds(s);
  const counts = new Map();
  for (const o of s.orders)if(o.status==="paid")counts.set(o.item,(counts.get(o.item)||0)+1);
  const members=new Map(s.users.map(u=>[u.uid,u]));
  const seller=id=>publicProfile(s,members.get(id));
  const sellerId=p=>s.creators?.["@"+p.id];
  const orderView=({uid:buyer,...o})=>({...o,seller:seller(s.orderCreators?.[o.id]),mine:!!uid&&s.orderCreators?.[o.id]===uid});
  let own = (a) => admin || a.uid === uid;
  return {
    me:me?{...me,name:titleCase(me.name||"Thành viên")}:me,
    admin,
    editor: !!context.editor,
    staff: roster(s),
    posts: (s.posts || []).filter((p) => admin || !p.hidden).map(p=>({...p,title:titleCase(p.title||"")})),
    settings: {
      ...settings,
      music:(settings.music||[]).map(({id})=>({id,name:"Music • Noxeras"})),
      ready: !!receiver,
      ...(admin ? { receiver } : {}),
    },
    categories: s.categories.filter(
      (c) => admin || visible.has(c.id),
    ).map(c=>({...c,name:titleCase(c.name||c.id||"Danh mục"),links:(c.links||[]).filter(id=>admin||visible.has(id))})),
    items: s.items.filter(p => admin || publicItem(s,p,visible) || (context.editor && sellerId(p)===uid)).map(p=>({
      ...Object.fromEntries(Object.entries(p).filter(([k])=>k!=="reserved")),
      ...(admin||context.editor&&sellerId(p)===uid?{capacity:physical(s,p)}:{}),
      name:titleCase(p.name||p.id||"Sản phẩm"), seller:seller(sellerId(p)),mine:!!uid && sellerId(p)===uid, stock:remaining(s,p), sales:counts.get(p.id)||0
    })),
    deposits: s.deposits
      .filter(own)
      .map((d) => ({ ...d, late: now > d.expires })),
    orders: s.orders.filter(own).map(o=>({...orderView(o),uid:o.uid})),
    soldByMe: uid?s.orders.filter(o=>s.orderCreators?.[o.id]===uid).map(orderView):[],
    ledger: s.ledger.filter(own),
    audit: s.audit.filter(own),
    ...(admin && context.owner ? {archive:s.archive || {}} : {}),
    users: admin ? s.users.map(({social,...u})=>u) : [],
    ...(admin && context.owner ? {promos:s.promos||[]} : {}),
  };
}
function action(s, ctx, op, b = {}, now = Date.now()) {
  const { uid, admin, seal, open } = ctx,
    user = s.users.find((a) => a.uid === uid);
  check(user, "Vui lòng đăng nhập.", 401);
  const contentOps = ["item","category","import","editPhoto","stock","fulfillment"];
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
      "inventory",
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
  function appendUnits(code,payload,needed,shared=false){
    check(seal,"Kho chưa sẵn sàng.",503);
    const parts=payload.split(/^---[ \t]*\r?$/m).map(t=>t.trim());
    check(parts.length<=100 && parts.every(t=>t && t.length<=16000),"Mỗi phần giao cần có nội dung, tối đa 16.000 ký tự và 100 phần/lần.");
    if(shared){
      check(parts.length===1,"Chỉ nhập một nội dung chung.");
      check(needed*parts[0].length<=64000,"Hãy rút ngắn hướng dẫn hoặc nhập ít lượt hơn.");
    }
    const units=shared?Array(needed).fill(parts[0]):parts;
    check(needed===undefined||units.length===needed,"Cần nhập đúng "+needed+" phần mới.");
    check(physical(s,{id:code,status:"sale"})+units.length<=500,"Kho tối đa 500 phần cho một sản phẩm.");
    const bucket="@"+code;
    const sealed=units.map(content=>seal({content},code));
    s.extraStock??={};
    const queue=s.extraStock[bucket]??=[];
    if(!s.vault[bucket])s.vault[bucket]=sealed.shift();
    queue.push(...sealed);
  }
  function saveItem(x, insert) {
    const creating=insert||!x.id;
    let code = creating ? unique("SP",k=>s.items.some(item=>item.id===k)||s.orders.some(o=>o.item===k)) : str(x.id,32,true);
    check(
      /^[A-Za-z0-9-]+$/.test(code),
      "Mã hàng chỉ gồm chữ, số và dấu gạch ngang.",
    );
    check(admin || creating || (ctx.editor && s.creators?.["@"+code]===uid),"Chỉ được sửa sản phẩm do mình đăng.",403);
    const old = s.items.find((a) => a.id === code);
    check(creating || old,"Không tìm thấy sản phẩm.",404);
    check(old?.status !== "sold" || old.batch, "Hàng đã bán không thể thay đổi.");
    const category=s.categories.find(c=>c.id===x.cat);
    const section=str(x.group??(old?.cat===x.cat?old.group:""),48);
    if(old&&!admin)check(old.cat===x.cat&&(old.group||"")===section,"Chỉ DEV được chuyển hàng.",403);
    check(!section||category?.groups?.includes(section),"Mảng này không còn trong danh mục.");
    check(!category?.groups?.length || section || op==="import" || old,"Hãy chọn một mảng.");
    if(old && s.creators?.["@"+code]!==uid)check(!x.payload && !x.password && !x.username,"Chỉ người đăng được thêm nội dung ẩn.",403);
    const v = {
      group:section || (op==="import"?category?.groups?.[0]||"":""),
      ...fields(x, "race fruit mastery beli fragments gear"),
      ...fields(x, "description warranty", 3000),
      id: code,
      name: titleCase(str(x.name, 110, true)),
      cat: str(x.cat),
      price: integer(x.price, 1),
      digital:x.digital===true,
      level: x.digital===true?1:integer(x.level||old?.level||1, 1, 99999),
      sea: x.digital===true?1:integer(x.sea||old?.sea||1, 1, 3),
      status: str(x.status),
      featured: admin ? x.featured === true : !!old?.featured,
      created: old?.created || now,
    };
    check(
      s.categories.some((c) => c.id === v.cat && (admin || !c.hidden)) &&
        ["sale", "draft", "hidden"].includes(v.status),
      "Kiểm tra danh mục và trạng thái.",
    );
    check(Array.isArray(x.images) && x.images.length <= 10);
    v.images = x.images.map(path => img(path, old?.images)).filter(Boolean);
    if(old && Boolean(old.digital)!==v.digital)check(false,"Tạo sản phẩm mới khi đổi loại.");
    if(v.digital || old?.batch || x.payload?.trim()){
      v.batch=true;
      const payload=str(x.payload,64000);
      const copies=integer(x.copies??1,1,100);
      check(copies===1||(v.digital&&payload),"Chỉ dùng chung hướng dẫn cho dịch vụ số.");
      if(payload){
        appendUnits(code,payload,copies>1?copies:undefined,copies>1);
      }
    }else if (x.username || x.password) {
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
    else {s.items.unshift(v);(s.creators??={})["@"+code]=uid;}
    return code;
  }
  switch (op) {
    case "login":
      if(ctx.owner && ctx.admin)s.ownerUid=uid;
      break;
    case "logout":
      break;
    case "promo":
      id=discounts.upsert(s,ctx,b,now);
      break;
    case "savePromo": {
      if(b.code==="")delete user.savedPromo;
      else user.savedPromo=discounts.available(s,ctx,b.code,now).code;
      id=uid;
      break;
    }
    case "profile":
      for(const key of ["avatarCrop","coverCrop"]){
        const c=b[key];
        if(c)user[key]={x:c.x,y:c.y,z:c.z};
        else if(key==="coverCrop"?b.coverId!==undefined:b.removePortrait||b.portraitId)delete user[key];
      }
      if(b.coverId!==undefined)user.coverId=b.coverId;
      user.name = titleCase(str(b.name, 60, true));
      if(b.social) user.social=socialData(b.social);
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
    case "studio": {
      check(ctx.owner && admin,"Chỉ DEV quản lý giao diện và nhạc.",403);
      const x=s.settings;
      if(b.audioId){
        check(/^[0-9a-f-]{36}$/.test(b.audioId));
        x.music??=[];check(x.music.length<12,"Tối đa 12 bài.");
        x.music.push({id:b.audioId,name:str(b.name,80,true)});
      }else if(b.removeSong){
        x.music=(x.music||[]).filter(song=>song.id!==b.removeSong);
      }else if(b.slot){
        check(["background","banner"].includes(b.slot));
        check(!b.file||/^\/media\/[a-f0-9-]{36}\.webp$/.test(b.file));
        x[b.slot]=b.file||"";
      }else {
        x.notice=b.text?.trim()?{id:random(),text:str(b.text,1500,true),at:now}:null;
      }
      break;
    }
    case "buy": {
      check(
        p && p.status === "sale" && publicItem(s, p) && remaining(s,p)>0,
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
      const sku=unique("MH",v=>s.orders.some(o=>o.sku===v),12);
      const note=p.digital ? str(b.note,1800) : "";
      const delivery=(p.digital||p.batch) ? seal({...open(s.vault["@"+id],id),note},order) : null;
      post(user, -total, "buy", order);
      if(offer){
        discounts.redeem(s,ctx,offer.code,now);
        if(user.savedPromo===offer.code)delete user.savedPromo;
      }
      if(delivery){
        (s.deliveries??={})[order]=delivery;
        const next=s.extraStock?.["@"+id]?.shift();
        if(next)s.vault["@"+id]=next;
        else delete s.vault["@"+id];
        p.batch=true;
      }
      if(!delivery || !s.vault["@"+id])p.status="sold";
      if(s.creators?.["@"+id])(s.orderCreators??={})[order]=s.creators["@"+id];
      s.orders.unshift({
        uid,
        id: order, sku,
        item: p.id, category:p.cat, digital:!!p.digital,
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
    case "inventory": {
      check(p && s.creators?.["@"+id]===uid,"Chỉ người đăng được xem kho riêng.",403);
      const pending=[s.vault["@"+id],...(s.extraStock?.["@"+id]||[])].filter(Boolean);
      const index=integer(b.index??0,0,Math.max(0,pending.length-1));
      check(p.status!=="sold"&&pending.length,"Hết hàng. Xem phần đã bán trong Đơn bán.");
      result={...open(pending[index],id),count:pending.length,index};
      break;
    }
    case "delivery":
      check(
        o && (o.uid === uid || s.orderCreators?.[o.id]===uid) && o.status === "paid",
        "Không có quyền xem bàn giao.",
        403,
      );
      result = s.deliveries?.[o.id] ? open(s.deliveries[o.id],o.id) : open(s.vault["@"+o.item],o.item);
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
    case "clearMediaPolicy":{
      check(admin&&ctx.owner,"Chỉ DEV có quyền gỡ khóa.",403);
      const account=target(id);
      check(account.mediaPolicy?.strikes===b.previous,"Lịch sử vi phạm vừa thay đổi.",409);
      delete account.mediaPolicy;
      break;
    }
    case "block":
      target(id).blocked = b.blocked === true;
      break;
    case "stock": {
      check(p && (admin || (ctx.editor && s.creators?.["@"+id]===uid)),"Bạn không quản lý sản phẩm này.",403);
      const max=physical(s,p);
      check(max===b.capacity && remaining(s,p)===b.previous,"Kho vừa thay đổi. Tải lại trước khi lưu.",409);
      check(Number.isSafeInteger(b.quantity)&&b.quantity>=0,"Số lượng phải là số nguyên từ 0 trở lên.");
      if(b.quantity>max){
        check(s.creators?.["@"+id]===uid,"Chỉ người đăng được nhập thêm hàng.",403);
        check(p.status!=="sold" || (p.batch && !s.vault["@"+id]),"Hãy tạo sản phẩm mới để giữ nguyên đơn cũ.");
        const needed=b.quantity-max;
        check(needed<=100 && b.quantity<=500,"Tối đa 100 phần mỗi lần và 500 phần trong kho.");
        check(!b.shared||p.digital===true,"Tài khoản phải có nội dung bàn giao riêng.");
        const payload=str(b.payload,64000,true);
        if(!p.digital){
          const parts=payload.split(/^---[ \t]*\r?$/m).map(t=>t.trim());
          const incoming=new Set(parts);
          check(incoming.size===parts.length,"Các phần tài khoản mới không được trùng nhau.");
          for(const entry of [s.vault["@"+id],...(s.extraStock?.["@"+id]||[])]){
            if(!entry)continue;
            const unit=open(entry,id);
            check(!incoming.has(unit.content??[unit.username,unit.password].join("\n")),"Nội dung tài khoản đã có trong kho.");
          }
        }
        appendUnits(id,payload,needed,b.shared===true);
        p.batch=true;
        if(p.status==="sold")p.status="sale";
      }else check(!b.payload&&!b.shared,"Kiểm tra lại số lượng trước khi nhập thêm.");
      p.reserved=physical(s,p)-b.quantity;
      break;
    }
    case "fulfillment": {
      check(o && (admin || (ctx.editor && s.orderCreators?.[id]===uid)),"Bạn không quản lý đơn này.",403);
      check(o.status==="paid" && (o.progress||"")===b.previous,"Đơn đã thay đổi. Hãy tải lại.",409);
      check(["Đã tiếp nhận","Đang xử lý","Cần liên hệ","Hoàn tất"].includes(b.progress));
      o.progress=b.progress;o.progressAt=now;
      break;
    }
    case "editPhoto": {
      const cat=b.kind==="category";
      check(cat||b.kind==="item");
      const row=(cat?s.categories:s.items).find(t=>t.id===id);
      check(row && (admin || (!cat && s.creators?.["@"+id]===uid)),"Bạn chỉ được chỉnh ảnh do mình đăng.",403);
      const url=img(b.image);
      check(url && (cat?row.image||"":row.images[0]||"")===b.previous,"Ảnh đã thay đổi. Hãy tải lại.",409);
      if(cat){row.image=url;row.groupVersion=(row.groupVersion||0)+1;}else row.images.splice(0,1,url);
      break;
    }
    case "branch": {
      check(admin,"Chỉ DEV được quản lý mảng.",403);
      const find=key=>s.categories.find(c=>c.id===key);
      const from=find(id),to=find(b.target);
      const fresh="Mảng đã thay đổi. Tải lại trước khi lưu.";
      check(from&&to&&b.version===(from.groupVersion||0),fresh,409);
      const linked=!!b.child,child=linked?find(b.child):null;
      const previous=str(b.previous,60);
      const index=linked?(from.links||[]).indexOf(b.child):(from.groups||[]).indexOf(previous);
      if(linked||previous)check(index>=0&&(!linked||child&&titleCase(child.name)===previous&&(child.groupVersion||0)===b.childVersion),fresh,409);
      const bump=c=>{c.groupVersion=(c.groupVersion||0)+1};
      const changed=from!==to;
      if(changed)check((to.groupVersion||0)===b.targetVersion,fresh,409);
      const remove=b.remove===true;
      check(!remove||(!linked&&previous&&!changed),"Không thể xóa mảng này.");
      const name=remove?"":titleCase(str(b.name,linked?60:48,true));
      const same=x=>x?.toLocaleLowerCase("vi-VN")===name.toLocaleLowerCase("vi-VN");
      const image=b.image===undefined?(linked?child.image:from.groupImages?.[index])||"":img(b.image);
      if(!remove){
        check(!(to.groups||[]).some((g,i)=>(changed||linked||index!==i)&&same(g))&&
          !(to.links||[]).some(k=>k!==b.child&&same(find(k)?.name)),"Nơi này đã có mảng trùng tên.");
      }
      const source=linked?from.links:[...(from.groups||[])];
      const target=changed?[...((linked?to.links:to.groups)||[])]:source;
      const max=target.length+1-(!changed&&index>=0?1:0);
      check(max<=(linked?50:20)||remove,"Danh mục đích đã đủ mảng.");
      const position=remove?0:integer(b.position,1,max)-1;
      if(linked){
        const seen=new Set();
        function walk(c){
          if(!c||seen.has(c.id))return;
          check(c!==to,"Không thể di chuyển vào chính mảng này hoặc mảng con.");
          seen.add(c.id);for(const key of c.links||[])walk(find(key));
        }
        walk(child);
        check(!changed||!target.includes(child.id),"Mảng đã nằm ở đây.");
        source.splice(index,1);target.splice(position,0,child.id);
        to.links=target;child.name=name;child.image=image;bump(child);
      }else{
        const photos=c=>(c.groups||[]).map((_,i)=>c.groupImages?.[i]||"");
        const oldPhotos=photos(from),newPhotos=changed?photos(to):oldPhotos;
        if(index>=0){
          source.splice(index,1);oldPhotos.splice(index,1);
          for(const item of s.items)if(item.cat===id&&item.group===previous){
            item.cat=to.id;item.group=name;
          }
        }
        if(!remove){target.splice(position,0,name);newPhotos.splice(position,0,image)}
        from.groups=source;from.groupImages=oldPhotos;
        to.groups=target;to.groupImages=newPhotos;
      }
      bump(from);if(changed)bump(to);
      break;
    }
    case "moveItem": {
      check(admin && p,"Chỉ DEV được chuyển hàng.",403);
      const to=s.categories.find(c=>c.id===b.cat);
      check(to && (!b.group||to.groups?.includes(b.group)),"Mảng không còn tồn tại.");
      check(p.cat===b.from && (p.group||"")===b.previous,"Sản phẩm đã được di chuyển. Hãy tải lại.",409);
      check(p.cat!==to.id||(p.group||"")!==(b.group||""),"Sản phẩm đã nằm ở đây. Chọn mảng khác.",409);
      p.cat=to.id;p.group=b.group||"";
      result.cat=p.cat;result.group=p.group;
      break;
    }
    case "category": {
      check(/^[a-zA-Z0-9-]{1,40}$/.test(id));
      let c = s.categories.find((a) => a.id === id);
      check(admin || !c,"Chỉ DEV được thay đổi danh mục đã đăng.",403);
      check(!s.categories.some(t=>t.id!==id&&t.id.toLowerCase()===id.toLowerCase()),"Mã danh mục đã tồn tại.");
      const entries=b.sections;
      if(entries!==undefined)check(Array.isArray(entries)&&entries.length<=20,"Mỗi danh mục có tối đa 20 mảng.");
      const groups=entries?entries.map(t=>titleCase(str(t.name,48,true))):b.groups===undefined?c?.groups||[]:[...new Set(str(b.groups,1200).split(/[,\n]/).map(titleCase).filter(Boolean))];
      check(groups.length<=20 && groups.every(x=>x.length<=48),"Tối đa 20 mảng, mỗi tên tối đa 48 ký tự.");
      check(new Set(groups.map(x=>x.toLowerCase())).size===groups.length,"Tên các mảng phải khác nhau.");
      const renames=new Map();
      const groupImages=groups.map((g,i)=>{
        const line=entries?.[i],prev=line?str(line.previous,48):g;
        const before=c?.groups?.indexOf(prev)??-1;
        if(line&&prev){
          check(before>=0&&!renames.has(prev),"Mảng đã thay đổi, hãy tải lại.",409);
          renames.set(prev,g);
        }
        return line?.image!==undefined?img(line.image):c?.groupImages?.[before]||"";
      });
      if(entries&&c)check(b.version===(c.groupVersion||0),"Danh mục vừa được cập nhật. Hãy tải lại.",409);
      const affected=s.items.filter(t=>t.cat===id&&t.group);
      if(!entries)check(affected.every(t=>groups.includes(t.group)),"Chuyển hàng trước khi xóa mảng.");
      const links=b.links??c?.links??[];
      check(Array.isArray(links)&&links.length<=50&&(!links.length||admin),"Chỉ DEV được liên kết danh mục.",403);
      const walk=(key,seen)=>{
        check(key!==id,"Không thể liên kết danh mục thành vòng.");
        if(seen.has(key))return;
        seen.add(key);
        const child=s.categories.find(t=>t.id===key);
        check(child,"Danh mục không còn tồn tại.");
        for(const sub of child.links||[])walk(sub,seen);
      };
      const visited=new Set();
      links.forEach(k=>walk(k,visited));
      let val = {
        links:[...new Set(links)],groups,groupImages,id,
        name: titleCase(str(b.name, 60, true)),
        image: b.image === undefined ? (c?.image || "") : img(b.image),
        description: str(b.description, 800),
        rank: integer(b.rank),
        hidden: b.hidden === true,
      };
      if (c && b.new === true) {
        check(Object.keys(val).every(k=>JSON.stringify(c[k])===JSON.stringify(val[k])),"Mã danh mục đã tồn tại. Chọn mã khác hoặc sửa danh mục cũ.",409);
        break;
      }
      if(c&&entries)for(const t of affected)t.group=renames.get(t.group)||"";
      val.groupVersion=(c?.groupVersion||0)+1;
      if (c) Object.assign(c, val);
      else s.categories.push(val);
      break;
    }
    case "removeBranch":{
      const child=s.categories.find(t=>t.id===id);
      const parents=s.categories.filter(t=>t.links?.includes(id));
      check(child&&parents.length===1&&parents[0].id===b.parent,"Hãy tách các liên kết khác trước khi xóa.",409);
      if(b.version!==undefined)check((parents[0].groupVersion||0)===b.version&&(child.groupVersion||0)===b.childVersion,"Mảng đã thay đổi. Hãy tải lại.",409);
      check(!child.links?.length,"Tách các mảng con trước khi xóa.",409);
      const parent=parents[0];
      for(const t of s.items)if(t.cat===id){t.cat=parent.id;t.group=""}
      parent.links=parent.links.filter(k=>k!==id);
      parent.groupVersion=(parent.groupVersion||0)+1;
      s.categories=s.categories.filter(t=>t.id!==id);
      break;
    }
    case "removeCategory":
      check(
        !s.items.some((a) => a.cat === id),
        "Hãy chuyển hết sản phẩm trước.",
      );
      for(const c of s.categories)if(c.links?.includes(id)){c.links=c.links.filter(x=>x!==id);c.groupVersion=(c.groupVersion||0)+1;}
      s.categories = s.categories.filter((c) => c.id !== id);
      break;
    case "item":
      id=saveItem(b, b.new === true);
      break;
    case "removeItem":
      check(p,"Sản phẩm không còn tồn tại.");
      s.items = s.items.filter((v) => v !== p);
      if(!s.orders.some(order=>order.item===id&&!s.deliveries?.[order.id]))delete s.vault["@" + id];
      if(s.extraStock)delete s.extraStock["@"+id];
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
    case "archive": {
      check(ctx.owner && admin,"Chỉ DEV được dọn lịch sử.",403);
      const archive = s.archive ??= {};
      if(b.scope==="order"){
        check(o,"Không tìm thấy đơn.");
        const bin=new Set(archive.orders||[]);
        if(b.restore===true)bin.delete(id);else bin.add(id);
        archive.orders=[...bin];
      }else if (b.scope === "audit") {
        archive.auditBefore = b.restore === true ? 0 : now;
        id = b.restore === true ? "Khôi phục nhật ký" : "Dọn nhật ký";
      } else {
        check(b.scope==="deposit" && d,"Không tìm thấy lệnh nạp.");
        check(b.restore===true || ["approved","rejected"].includes(d.status) ||
          (d.status==="pending" && d.expires < now),
          "Giữ lại lệnh đang xử lý hoặc cần đối soát.",409);
        const ids = new Set(archive.deposits || []);
        if (b.restore===true) ids.delete(id); else ids.add(id);
        archive.deposits = [...ids];
      }
      break;
    }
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
        title: titleCase(str(b.title, 100, true)),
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
        { ...(b.logo === undefined ? {} : {logo: img(b.logo)}),
          ...(b.banner === undefined ? {} : {banner: img(b.banner)}) },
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

module.exports = { publicProfile, Fault, check, bank, initial, profile, view, action, roster, quote };

