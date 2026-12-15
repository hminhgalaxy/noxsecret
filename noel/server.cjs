const policy=require("./media-policy.cjs");
const finder=require("./media-search.cjs");
const {createHmac} = require("node:crypto");
const {isIP} = require("node:net");
const { portrait, readPortrait, summary, notices } = require("./account.cjs");
const { owner, ownerEmail } = require("./access.cjs");
const { receiver, image, webhook, create, paymentStatus } = require("./payos.cjs");
const { cloud, sessions, media, request } = require("./cloud.cjs");

const { chat } = require("./chat.cjs");
const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { extname } = require("node:path");
const sharp = require("sharp");
const { auth } = require("./auth.cjs");
const { firebaseConfig } = require("./config.cjs");
const { Fault, check, action, view, profile, quote } = require("./core.cjs");
const { vault, captcha, enabled } = require("./store.cjs");
const env = process.env,
  app = new URL(env.APP_URL || "http://localhost:3000"),
  dir = env.DATA_DIR || "data";
const secrets = env.INVENTORY_KEY
  ? vault(Buffer.from(env.INVENTORY_KEY, "base64"))
  : null;
if (require.main === module && !secrets)
  throw Error(
    "Thiếu INVENTORY_KEY. Hãy cấu hình khóa riêng trước khi khởi động.",
  );
const store = cloud(secrets, receiver);
const support = chat(secrets, request);
const rates = new Map();
setInterval(() => {
  for (const m of [rates])
    for (let [k, v] of m) if (v.exp < Date.now()) m.delete(k);
}, 60000).unref();
function limit(k, n) {
  const t = Date.now();
  let r = rates.get(k);
  if (!r || r.exp < t) rates.set(k, (r = { count: 0, exp: t + 60000 }));
  check(++r.count <= n, "Quá nhiều yêu cầu. Thử lại sau một phút.", 429);
}
async function body(req, max) {
  let a = [],
    len = 0;
  for await (const c of req) {
    len += c.length;
    check(len <= max, "Dung lượng quá lớn.", 413);
    a.push(c);
  }
  return Buffer.concat(a);
}
const mime = {
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".css": "text/css",
  ".html": "text/html",
  ".woff2": "font/woff2",
  ".csv": "text/csv",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
};
async function handle(req, res) {
  let ctx, op;
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' https://www.gstatic.com https://accounts.google.com https://challenges.cloudflare.com https://apis.google.com; img-src 'self' data: blob: https:; media-src 'self' blob:; style-src 'self' 'unsafe-inline' https://accounts.google.com; frame-src https://accounts.google.com https://challenges.cloudflare.com https://*.firebaseapp.com; connect-src 'self' https://*.googleapis.com https://accounts.google.com https://challenges.cloudflare.com https://*.firebaseapp.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  );
  function json(data, status = 200) {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
    });
    res.end(JSON.stringify(data));
  }
  try {
    const parsed = new URL(req.url, app);
    let path = parsed.pathname;
    if (path === "/api/noel" || path === "/api/router" || path === "/api/router.js") {
      const op = req.query?.op || parsed.searchParams.get("op"),
        photo = req.query?.photo || parsed.searchParams.get("photo");
      path = photo ? "/media/" + photo : "/api/" + op;
    }
    if (/^\/media\/[a-f0-9-]{36}\.mp3$/.test(path)){
      const id=path.slice(7,-4);
      const track=(await store.get()).settings.music?.find(x=>x.id===id);
      check(track,"Bài hát không còn trong danh sách.",404);
      const file=await media(id);
      res.setHeader("Content-Type","audio/mpeg");
      res.setHeader("Accept-Ranges","bytes");
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||"");
      if(range){
        const from=Number(range[1]),to=Math.min(file.length-1,range[2]?Number(range[2]):file.length-1);
        if(from>to){res.statusCode=416;res.setHeader("Content-Range","bytes */"+file.length);return res.end()}
        res.statusCode=206;
        res.setHeader("Content-Range","bytes "+from+"-"+to+"/"+file.length);
        res.setHeader("Content-Length",to-from+1);
        return res.end(file.subarray(from,to+1));
      }
      res.setHeader("Content-Length",file.length);
      return res.end(file);
    }
    if (path.startsWith("/media/")) {
      const buffer = await media(path.slice(7).replace(/\.webp$/, ""));
      res.setHeader("Content-Type", "image/webp");
      return res.end(buffer);
    }

    if (!path.startsWith("/api/")) {
      if (path === "/") path = "/index.html";
      else if (/^\/[a-z-]+\/?$/.test(path))
        path = path.replace(/\/$/, "") + "/index.html";
      if (path === "/robots.txt")
        return res.end(
          "User-agent: *\nAllow: /\nSitemap: " + app.origin + "/sitemap.xml\n",
        );
      if (path === "/sitemap.xml") {
        res.setHeader("Content-Type", "application/xml");
        return res.end(
          (await readFile("dist/sitemap.xml", "utf8")).replaceAll(
            "https://shop.invalid",
            app.origin,
          ),
        );
      }
      check(
        /^\/(?:[\w-]+\/)?[\w.-]+$/.test(path) &&
          Object.hasOwn(mime, extname(path)),
        "Không tìm thấy trang.",
        404,
      );
      const file = await readFile(
        (path.startsWith("/media/") ? dir : "dist") + path,
      ).catch(() => null);
      check(file, "Không tìm thấy tệp.", 404);
      res.setHeader("Content-Type", mime[extname(path)]);
      return res.end(file);
    }
    op = path.slice(5);
    if (op === "payos-webhook") {
      check(req.method === "POST", "POST only", 405);
      await webhook(
        store,
        req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)
          ? req.body
          : JSON.parse((req.body ?? (await body(req, 64000))).toString()),
      );
      return json({ success: true });
    }
    enabled(op);
    check(
      req.method === "POST" && req.headers.origin === app.origin,
      "Yêu cầu không hợp lệ.",
      403,
    );
    const ip =
      (env.VERCEL && req.headers["x-real-ip"]) ||
      (env.TRUST_PROXY === "1" && req.headers["x-real-ip"]) ||
      req.socket.remoteAddress;
    limit(ip, ["login", "reset", "register"].includes(op) ? 120 : 200);
    if (["login", "register", "reset"].includes(op)) limit(ip + op, 8);
    let b =
      ["upload","song"].includes(op)
        ? {}
        : req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)
          ? req.body
          : JSON.parse((req.body ?? (await body(req,op==="profile"?4300000:512000))).toString());
    check(b && typeof b === "object" && !Array.isArray(b));
    if (["register", "reset", "login"].includes(op)) {
      await captcha(b.token, op, env.TURNSTILE_SECRET_KEY, app.hostname);
      if (op === "register") {
        check(
          typeof b.email === "string" &&
            b.email.length <= 254 &&
            typeof b.password === "string" &&
            b.password.length >= 8 &&
            b.password.length <= 128 &&
            typeof b.name === "string" &&
            b.name.trim() &&
            b.name.length <= 60,
          "Kiểm tra lại email, mật khẩu và tên hiển thị.",
        );
        const response = await fetch(
          "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" +
            firebaseConfig.apiKey,
          {
            method: "POST",
            headers: { "content-type": "application/json", "X-Firebase-Locale":"vi" },
            body: JSON.stringify({
              email: b.email,
              password: b.password,
              returnSecureToken: true,
            }),
            signal: AbortSignal.timeout(12000),
          },
        );
        check(
          response.ok,
          "Không thể đăng ký. Hãy kiểm tra email và độ mạnh của mật khẩu.",
        );
        const created = await response.json();
        await auth.updateUser(created.localId, { displayName: b.name.trim() });
        if(await require("./mail.cjs").deliver(auth,b.email.trim(),true,app.origin))return json({});
        const mail = await fetch(
          "https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=" +
            firebaseConfig.apiKey,
          {
            method: "POST",
            headers: { "content-type": "application/json", "X-Firebase-Locale":"vi" },
            body: JSON.stringify({
              requestType: "VERIFY_EMAIL",
              idToken: created.idToken,
            }),
            signal: AbortSignal.timeout(12000),
          },
        );
        check(
          mail.ok,
          "Đã tạo tài khoản. Đăng nhập để gửi lại thư xác minh.",
          503,
        );
        return json({});
      }
      if (op === "reset") {
        check(
          typeof b.email === "string" &&
            b.email.length < 255 &&
            b.email.includes("@"),
        );
        limit("mail:" + b.email.toLowerCase(), 3);
        b.email=b.email.trim();
        if(await require("./mail.cjs").deliver(auth,b.email,false,app.origin))return json({});
        let r = await fetch(
          "https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=" +
            firebaseConfig.apiKey,
          {
            method: "POST",
            headers: { "content-type": "application/json", "X-Firebase-Locale":"vi" },
            body: JSON.stringify({
              email: b.email,
              requestType: "PASSWORD_RESET",
            }),
            signal: AbortSignal.timeout(10000),
          },
        );
        check(
          r.ok || (await r.json()).error?.message === "EMAIL_NOT_FOUND",
          "Chưa gửi được email. Hãy thử lại sau.",
          503,
        );
        return json({});
      }
    }
    if (op === "catalog") return json(view(await store.get()));
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    check(token, "Đăng nhập lại để tiếp tục.", 401);
    const t = await auth.verifyIdToken(token, true).catch((error) => {
      if (
        [
          "auth/internal-error",
          "auth/network-request-failed",
          "app/network-error",
        ].includes(error.code)
      )
        throw new Fault(
          "Chưa kết nối được dịch vụ đăng nhập. Hãy thử lại.",
          503,
        );
      return null;
    });
    check(
      t && t.email_verified && t.email,
      "Vui lòng xác minh email và đăng nhập lại.",
      401,
    );
    const record = await auth.getUser(t.uid);
    check(
      !record.disabled && record.emailVerified,
      "Tài khoản chưa sẵn sàng.",
      403,
    );
    check(
      record.email === t.email,
      "Email đã thay đổi. Hãy đăng nhập lại.",
      401,
    );
    const isOwner = owner(record);
    ctx = { uid: t.uid, admin: isOwner, owner: isOwner, ...secrets };
    if (["buy","quote","savePromo"].includes(op) && b.code && env.INVENTORY_KEY) {
      const address = String((env.VERCEL ? req.headers["x-real-ip"] : ip) || "").trim().replace(/^::ffff:(?=\d+\.)/i,"");
      const family = isIP(address);
      if (family) {
        const canonical = family===6 ? new URL("http://["+address+"]/").hostname : address;
        ctx.networkTag = code => createHmac("sha256",env.INVENTORY_KEY)
          .update("nx:promo:v1:"+code+":"+canonical).digest("hex");
      }
    }
    function authorize(s) {
      let u = s.users.find((x) => x.uid === t.uid);
      ctx.editor =
        !isOwner && u?.editor === true && u.adminEmail === record.email;
      return u;
    }
    if (op === "login") {
      check(
        Date.now() / 1000 - t.auth_time < 600,
        "Vui lòng đăng nhập lại.",
        401,
      );
      const state = await store.run((s) => {
        profile(
          s,
          {
            uid: t.uid,
            name: t.name,
            email: t.email,
            avatar: t.picture,
            joined: Date.parse(record.metadata.creationTime),
            provider: record.providerData.map((p) => p.providerId).join(", "),
          },
          Date.now(),
        );
        const u = authorize(s);
        u.lastLogin = u.lastSeen = Date.now();
        action(s, ctx, "login");
        return view(s, ctx);
      });
      await sessions.issue(req, res, t);
      return json({ state });
    }
    const [,current] = await Promise.all([sessions.require(req, res, t), store.get()]);
    const user = authorize(current);
    check(user, "Vui lòng đăng nhập lại.", 401);
    // Keep previous orders and payment reconciliation accessible while suspended.
    const readable=["state","logout","delivery","payment-status","qr","portrait","ping","notifications","chat-read","chat-list","chat-image"];
    if(!readable.includes(op))policy.active(user);
    ctx.checkMedia=bytes=>policy.moderate(bytes,store,ctx.uid);
    if(op==="image-search"||op==="image-select"){
      limit(ctx.uid+":"+op,op==="image-search"?6:12);
      return json(await (op==="image-search"?finder.search:finder.select)(b,store,ctx.uid));
    }
    if (["chat-list","chat-read","chat-send","chat-image","chat-delete"].includes(op)) {
      limit(ctx.uid + ":" + op, op === "chat-send" ? 18 : 80);
      return json(await support(op,b,ctx,current));
    }
    if (op === "portrait") {
      limit(ctx.uid+":portrait",25);
      return json(await readPortrait(b.cover?{portraitId:user.coverId}:user,secrets,request));
    }
    if (op === "dashboard") {
      limit(ctx.uid+":dashboard",25);
      return json(summary(current,ctx));
    }
    if (["quote","savePromo","promo"].includes(op)) {
      limit(ctx.uid+":promotion",25);
      if (op==="quote") return json(quote(current,ctx,b));
      if (op==="promo") check(isOwner,"Chỉ DEV quản lý mã giảm giá.",403);
    }
    if (op === "notifications") return json(notices(current,user));
    if (op === "mark-read") {
      limit(ctx.uid+":mark-read",10);
      check(Number.isSafeInteger(b.at) && b.at>0 && b.at<=Date.now());
      return json(await store.run(s=>{
        const u=authorize(s);
        check(u,"Vui lòng đăng nhập lại.",401);
        u.readAt=Math.max(u.readAt||0,b.at);
        return notices(s,u);
      }));
    }
    if(op==="memberPhoto"){
      limit(ctx.uid+":memberPhoto",60);
      const member=current.users.find(u=>u.code===b.code);
      if(!member||member.social?.private===true)return json({});
      const cover=b.cover===true,portraitId=cover?member.coverId:member.portraitId;
      if(!portraitId)return json({});
      const data=await readPortrait({uid:member.uid,portraitId},secrets,request);
      return json({image:data.image,crop:cover?member.coverCrop:member.avatarCrop});
    }
    if(op==="member"){
      const member=current.users.find(u=>u.code===b.code);
      check(member && b.code,"Không tìm thấy thành viên.",404);
      return json(require("./core.cjs").publicProfile(current,member));
    }
    if (op === "profile") {
      limit(ctx.uid+":profile-edit",8);
      check(typeof b.name==="string" && b.name.trim().length && b.name.length<=60,"Kiểm tra tên hiển thị.");
      const photo=b.photo,cover=b.cover,removeCover=b.removeCover;
      b={name:b.name,social:b.social,removePortrait:b.removePortrait===true,avatarCrop:b.avatarCrop,coverCrop:b.coverCrop};
      for(const c of [b.avatarCrop,b.coverCrop])if(c!==undefined)
        check(c&&Number.isFinite(c.x)&&c.x>=0&&c.x<=100&&Number.isFinite(c.y)&&c.y>=0&&c.y<=100&&Number.isFinite(c.z)&&c.z>=1&&c.z<=4,"Khung ảnh không hợp lệ.");
      if(cover)b.coverId=await portrait(cover,ctx.uid,secrets,request,true,true,ctx.checkMedia);else if(removeCover===true)b.coverId="";
      if(photo)b.portraitId=await portrait(photo,ctx.uid,secrets,request,false,true,ctx.checkMedia);
    }
    if (op === "role") {
      check(isOwner, "Chỉ DEV được cấp quyền.", 403);
      const key=String(b.email||"").trim();
      const member=current.users.find(u=>u.uid===key) || current.users.find(u=>u.code===key.toUpperCase());
      check(member || key.includes("@"),"Không tìm thấy ID thành viên.");
      const email = String(member?.email||key)
        .trim()
        .toLowerCase();
      check(
        (member || /^[a-z0-9._+-]+@gmail[.]com$/.test(email)) && email !== ownerEmail && member?.uid !== ctx.uid,
        "Nhập Gmail của thành viên khác.",
      );
      const found = b.grant ? await (member ? auth.getUser(member.uid) : auth.getUserByEmail(email)).catch(() => null) : null;
      const target = b.grant
        ? current.users.find((u) => u.uid === found?.uid)
        : current.users.find(
            (u) => u.editor && u.adminEmail?.toLowerCase() === email,
          );
      check(
        target && (!member||target.uid===member.uid) &&
          (!b.grant ||
            (found?.emailVerified &&
              !found.disabled &&
              found.email === target.email)),
        "Thành viên cần xác minh email và đăng nhập shop trước khi được cấp quyền.",
      );
      b = { id: target.uid, email: target.email, grant: b.grant };
    }
    if (op === "qr") {
      const d = current.deposits.find(
        (x) => x.id === b.id && x.uid === ctx.uid,
      );
      check(
        d &&
          d.status === "pending" &&
          d.expires > Date.now() &&
          receiver &&
          (d.receiver?.settlementAccount || d.receiver?.account) === receiver.account &&
          d.receiver?.bank === receiver.bank,
        "Lệnh không còn khả dụng.",
        409,
      );
      limit(ctx.uid + ":qr", 35);
      return json(image(d));
    }
    if (op === "ping") {
      limit(ctx.uid + ":ping", 10);
      if (Date.now() - (user.lastSeen || 0) > 30000)
        await store.run((s) => {
          authorize(s).lastSeen = Date.now();
        });
      return json({});
    }
    limit(
      ctx.uid + ":" + op,
      ["buy", "deposit", "upload"].includes(op) ? 15 : 80,
    );
    if (op === "deposit") {
      check(Number.isSafeInteger(b.amount) && b.amount>=2000 && b.amount<=current.settings.max,
        "Số tiền nạp phải từ 2.000đ và không vượt quá hạn mức.");
      return json(await create(store, ctx, b, app.origin));
    }
    if (op === "payment-status") {
      limit(ctx.uid + ":pay-status", 20);
      return json(await paymentStatus(store,ctx,b.id));
    }
    if (op === "state") return json(view(current, ctx));
    if(op==="studio")check(isOwner&&!b.audioId,"Chỉ DEV được thay đổi.",403);
    if(op==="song"){
      check(isOwner,"Chỉ DEV được thêm nhạc.",403);
      limit(ctx.uid+":music",12);
      check((current.settings.music||[]).length<12,"Tối đa 12 bài.");
      const raw=req.body??await body(req,4000000);
      check(Buffer.isBuffer(raw)&&raw.length<=4000000&&raw.length>4&&(raw.toString("ascii",0,3)==="ID3"||(raw[0]===255&&(raw[1]&224)===224)),"Chọn MP3 dưới 4 MB.");
      const audioId=crypto.randomUUID();
      await media(audioId,raw);
      b={audioId,name:"Music • Noxeras"};
      op="studio";
    }
    if (op === "upload") {
      check(ctx.admin || ctx.editor, "Thiếu quyền.", 403);
      const jsonUpload = req.headers["content-type"]?.split(";")[0].trim() === "application/json";
      let type = req.headers["x-file-type"] || req.headers["content-type"];
      let raw = req.body ?? await body(req, jsonUpload ? 4050000 : 4000000);
      if (jsonUpload) {
        const input = Buffer.isBuffer(raw) || typeof raw === "string" ? JSON.parse(raw.toString()) : raw;
        check(typeof input?.image==="string" && input.image.length<=4000000 &&
          /^[a-zA-Z0-9+/]+={0,2}$/.test(input.image),"Dữ liệu ảnh chưa đầy đủ.");
        raw = Buffer.from(input.image,"base64");
        type = input.mime;
      }
      check(["image/jpeg","image/png","image/webp","image/gif"].includes(type),"Định dạng ảnh không hỗ trợ.");
      check(Buffer.isBuffer(raw) && raw.length && raw.length <= 4000000,"Ảnh phải nhỏ hơn hoặc bằng 4 MB.");
      let buffer;
      try {
        const file = sharp(raw,{animated:true,limitInputPixels:32000000,failOn:"error"});
        const meta = await file.metadata();
        check("image/"+meta.format === type,"Ảnh không đúng định dạng.");
        if (!meta.pages || meta.pages===1) file.rotate();
        buffer = await file.resize({width:1800,withoutEnlargement:true}).webp({quality:85}).toBuffer();
      } catch (error) {
        if (error instanceof Fault) throw error;
        throw new Fault("Không thể xử lý ảnh. Thử ảnh nhỏ hơn hoặc GIF ít khung hình hơn.");
      }
      await ctx.checkMedia(buffer);
      // Replaying an interrupted upload writes the same media object.
      const id = createHmac("sha256",env.INVENTORY_KEY).update("nx:media:v1:"+ctx.uid+":")
        .update(buffer).digest("hex").slice(0,36);
      const url = "/media/" + id + ".webp";
      check(buffer.length<=4000000,"Ảnh sau xử lý quá lớn.");
      await media(url.slice(7, -5), buffer);
      await store.run((s) =>
        s.audit.unshift({
          uid: t.uid,
          at: Date.now(),
          op,
          id: url,
          result: "ok",
        }),
      );
      return json({ url });
    }
    if (["item", "import", "buy", "delivery","inventory"].includes(op)||(op==="stock"&&b.payload))
      check(secrets, "Chưa cấu hình khóa kho hàng.", 503);
    const data = await store.run((s) => {
      let profile = authorize(s);
      if(!readable.includes(op))policy.active(profile);
      if (op === "logout") profile.lastLogout = Date.now();
      return {
        result: action(s, ctx, op, b),
        state: view(s, ctx),
      };
    });
    if (op === "logout") await sessions.end(req, res);
    json(data);
  } catch (e) {
    if(e.mediaWarning)return json({error:e.message,code:"NX_MEDIA_POLICY"},403);
    if (ctx && /^[a-zA-Z]{1,24}$/.test(op))
      try {
        await store.run((s) =>
          s.audit.unshift({
            uid: ctx.uid,
            at: Date.now(),
            op,
            result: "error",
          }),
        );
      } catch {}
    if (e instanceof Fault)
      return json({ error: e.message, code: "NX_" + e.status }, e.status);
    if (e instanceof SyntaxError)
      return json({ error: "Dữ liệu sai định dạng.", code: "NX_JSON" }, 400);
    json(
      {
        error: "Không thể xử lý. Vui lòng kiểm tra cấu hình hoặc thử lại.",
        code: "NX_SERVER",
      },
      500,
    );
  }
}
if (require.main === module)
  createServer(handle).listen(
    Number(env.PORT || 3000),
    env.HOST || "127.0.0.1",
    () => console.log("Noxeras Shop", app.origin),
  );

module.exports = { handle };


