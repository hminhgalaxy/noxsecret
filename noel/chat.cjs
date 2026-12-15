// Separate, encrypted support records. No customer chat data is public media.
const { createHash, randomUUID } = require("node:crypto");
const sharp = require("sharp");
const { check, roster } = require("./core.cjs");
const hash = uid => createHash("sha256").update(uid).digest("hex");
const threadPath = uid => "support/" + hash(uid);
const imagePath = (uid, id) => "support-media/" + hash(uid) + "/" + id;
const staff = ctx => !!(ctx.admin || ctx.editor);
function chat(box, request) {
  const channelKey=(uid,channel)=>channel ? JSON.stringify([uid,channel]) : uid;
  async function read(uid,channel,cas = false) {
    const path = threadPath(channelKey(uid,channel));
    const r = await request(path, "GET", undefined, cas ? {"X-Firebase-ETag":"true"} : {});
    const raw = await r.json();
    const data = raw ? box.open(raw, path) : {uid,channel,messages: [], updatedAt: 0};
    check(data.uid === uid && (data.channel||"")===channel, "Không tìm thấy cuộc trò chuyện.", 404);
    return {data, tag: r.headers.get("etag")};
  }
  function target(ctx, b, current) {
    const uid = staff(ctx) && b.uid ? b.uid : ctx.uid;
    check(typeof uid === "string" && uid.length <= 128, "Cuộc trò chuyện không hợp lệ.");
    check(staff(ctx) || !b.uid || b.uid === ctx.uid, "Không có quyền truy cập.", 403);
    const u = current.users.find(x => x.uid === uid);
    check(u, "Không tìm thấy tài khoản.", 404);
    return u;
  }
  async function handle(op, b, ctx, current) {
    check(box, "Hỗ trợ tạm thời chưa sẵn sàng.", 503);
    if(b.asCustomer===true && staff(ctx))ctx={...ctx,admin:false,editor:false};
    const ownChannel = ctx.admin ? "dev" : hash("support:"+ctx.uid).slice(0,24);
    const channel = b.channel || "";
    check(typeof channel==="string" && (!channel || roster(current).some(person=>person.id===channel)),"Người hỗ trợ không còn khả dụng.",404);
    check(!staff(ctx)||!channel||channel===ownChannel,"Không có quyền xem cuộc trò chuyện này.",403);
    if (op === "chat-list") {
      check(staff(ctx), "Không có quyền xem danh sách.", 403);
      const raw = await (await request("support")).json();
      const users = new Map(current.users.map(u => [u.uid,u]));
      return {staff:roster(current),threads: Object.entries(raw || {}).map(([key, value]) => {
        const t = box.open(value, "support/" + key), last = t.messages.at(-1);
        if(t.channel && t.channel!==ownChannel)return null;
        return {uid:t.uid,channel:t.channel||"", name:require("./core.cjs").publicProfile(current,users.get(t.uid))?.name || "Khách hàng", updatedAt:t.updatedAt,
          preview:last?.text?.slice(0,120) || (last?.image ? "Ảnh đính kèm" : ""), waiting:last?.role === "CUSTOMER"};
      }).filter(t => t && users.has(t.uid)).sort((a,b) => b.updatedAt-a.updatedAt)};
    }
    const u = target(ctx,b,current), uid = u.uid, bucket=channelKey(uid,channel);
    if(op==="chat-delete"){
      check(ctx.admin && !b.asCustomer,"Chỉ DEV được xóa tin nhắn.",403);
      for(let i=0;i<5;i++){
        const {data,tag}=await read(uid,channel,true);
        const m=data.messages.find(x=>x.id===b.id);
        check(tag && m && m.sender===uid && m.role==="CUSTOMER","Không thể xóa tin này.",403);
        data.messages=data.messages.filter(x=>x!==m);
        data.updatedAt=data.messages.at(-1)?.at||0;
        const path=threadPath(bucket);
        if(!(await request(path,"PUT",box.seal(data,path),{"if-match":tag})).ok)continue;
        if(m.image)await request(imagePath(bucket,m.image),"DELETE");
        return {ok:true};
      }
      check(false,"Hãy thử lại.",409);
    }
    if (op === "chat-read") {
      const {data} = await read(uid,channel);
      return {staff:roster(current),messages:data.messages.slice(-100).map(({sender,...m}) => ({...m, mine:sender===ctx.uid})), name:require("./core.cjs").publicProfile(current,u).name, updatedAt:data.updatedAt};
    }
    if (op === "chat-image") {
      check(typeof b.id === "string" && /^[a-f0-9-]{36}$/.test(b.id), "Ảnh không hợp lệ.");
      const {data} = await read(uid,channel);
      check(data.messages.some(m => m.image === b.id), "Không tìm thấy ảnh.", 404);
      const path = imagePath(bucket,b.id), raw = await (await request(path)).json();
      check(raw,"Không tìm thấy ảnh.",404);
      return {image:box.open(raw,path)};
    }
    check(op === "chat-send", "Không tìm thấy thao tác.",404);
    check(typeof b.key === "string" && /^[a-f0-9-]{36}$/.test(b.key), "Yêu cầu không hợp lệ.");
    const text = typeof b.text === "string" ? b.text.trim() : "";
    check(text.length <= 1800 && (text || b.image), "Nhập tin nhắn hoặc chọn ảnh (tối đa 1.800 ký tự).");
    const actor = current.users.find(x => x.uid === ctx.uid);
    // Stable attachment ID for retries; the record is only readable once committed.
    const id = hash(ctx.uid + ":" + b.key), imageId = b.image ? randomUUID() : null;
    let attachment;
    if (b.image) {
      check(typeof b.image === "string" && b.image.length <= 400000 && /^[A-Za-z0-9+/]+={0,2}$/.test(b.image), "Ảnh quá lớn hoặc không hợp lệ.");
      try {
        const input = sharp(Buffer.from(b.image,"base64"),{limitInputPixels:8000000, failOn:"error"});
        const meta = await input.metadata();
        check(["jpeg","png","webp"].includes(meta.format), "Chỉ hỗ trợ ảnh JPG, PNG và WebP.");
        attachment = await input.rotate().resize({width:960,height:960,fit:"inside",withoutEnlargement:true}).webp({quality:68}).toBuffer();
        check(attachment.length <= 170000, "Ảnh quá lớn. Hãy chọn ảnh nhỏ hơn.");
      } catch { check(false,"Không đọc được ảnh. Hãy chọn ảnh JPG, PNG hoặc WebP."); }
    }
    if(attachment)await ctx.checkMedia(attachment);
    let saved = false;
    for (let attempt=0;attempt<7;attempt++) {
      const {data,tag} = await read(uid,channel,true);
      if (data.messages.some(m => m.id === id && m.sender === ctx.uid)) return {ok:true};
      check(data.messages.length < 1000,"Hộp thoại đã đầy. Vui lòng liên hệ hỗ trợ.");
      check(tag,"Không thể lưu cuộc trò chuyện. Thử lại.",503);
      if (attachment && !saved) {
        const p = imagePath(bucket,imageId);
        await request(p,"PUT",box.seal("data:image/webp;base64,"+attachment.toString("base64"),p));
        saved = true;
      }
      data.messages.push({id,sender:ctx.uid,name:require("./core.cjs").publicProfile(current,actor)?.name || "Noxeras",role:ctx.admin?"DEV":ctx.editor?"ADMIN":"CUSTOMER",text,image:imageId,at:Date.now()});
      data.updatedAt = Date.now();
      const r = await request(threadPath(bucket),"PUT",box.seal(data,threadPath(bucket)),{"if-match":tag});
      if (r.ok) return {ok:true};
    }
    check(false,"Hệ thống đang bận, thử lại sau.",503);
  }
  return handle;
}
module.exports = {chat};
