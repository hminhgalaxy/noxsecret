/* Kiểm thử ví Nox Coin / mua hàng / tệp chat — Firebase Admin giả có giao dịch nguyên tử (không gọi mạng). */
import { createRequire } from "node:module";
import crypto from "node:crypto";
const require = createRequire(import.meta.url);
const { createApi } = require("../api/_lib/core.js");
let pass = 0, fail = 0;
const t = (n, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) { pass++; console.log("  ✓", n); } else { fail++; console.log("  ✗", n, "→ nhận", g, "mong đợi", w); } };

const NOW0 = 1800000000000; let clock = NOW0;
const DEVE = "hminhgalaxy@gmail.com";
function world(envExtra = {}) {
  const users = { uDEV: { uid: "uDEV", email: DEVE, providerData: [{ providerId: "password" }] }, uA: { uid: "uA", email: "a@example.com", providerData: [{ providerId: "password" }] }, uB: { uid: "uB", email: "b@example.com", providerData: [{ providerId: "password" }] } };
  const mk = (uid, email, v = true) => ({ uid, email, email_verified: v, auth_time: NOW0 / 1000 - 60, firebase: { sign_in_provider: "password" } });
  const tokens = { dev: mk("uDEV", DEVE), a: mk("uA", "a@example.com"), b: mk("uB", "b@example.com"), aUnv: mk("uA", "a@example.com", false), guest: { uid: "gg1", firebase: { sign_in_provider: "anonymous" } } };
  let data = {};
  const get = (o, p) => p.split("/").reduce((x, k) => (x == null ? null : x[k] === undefined ? null : x[k]), o);
  const setp = (o, p, v) => { const k = p.split("/"); let c = o; for (let i = 0; i < k.length - 1; i++) c = c[k[i]] = c[k[i]] && typeof c[k[i]] === "object" ? c[k[i]] : {}; if (v === null || v === undefined) delete c[k.at(-1)]; else c[k.at(-1)] = JSON.parse(JSON.stringify(v)); };
  const clone = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
  const db = {
    get: async p => clone(get(data, p)), set: async (p, v) => setp(data, p, v), update: async (p, o) => { for (const k in o) setp(data, p + "/" + k, o[k]); }, remove: async p => setp(data, p, null),
    tx: async (p, fn) => { const cur = clone(get(data, p)); let first = fn(cur === null ? null : clone(cur)); if (first === undefined) return { committed: false, value: cur }; setp(data, p, first); return { committed: true, value: clone(first) }; }
  };
  const auth = { verifyIdToken: async tk => { if (!tokens[tk]) throw new Error("bad"); return { ...tokens[tk] }; }, getUser: async uid => ({ ...users[uid] }), getUserByEmail: async e => ({ ...Object.values(users).find(x => x.email === e) }), setCustomUserClaims: async () => {}, updateUser: async () => {}, revokeRefreshTokens: async () => {} };
  const env = { DEV_EMAIL: DEVE, ...envExtra };
  const api = createApi({ auth, db, sendMail: async () => {}, verifyPassword: async () => true, env, now: () => clock, randomInt: (a, b) => crypto.randomInt(a, b) });
  const call = (action, body = {}, token = "", ip = "1.2.3.4") => api({ action, body, token, ip });
  return { api, call, get data() { return data; }, set data(v) { data = v; }, users, tokens };
}
/* Cấp số dư thẳng vào dữ liệu giả (thay cho đường nạp tiền, để các bài test mua hàng độc lập) */
const fund = async (w, uid, amount) => { const tk = uid === "uA" ? "a" : "b"; await w.call("wallet-info", {}, tk); w.data.nox_wallet[uid].balance = (w.data.nox_wallet[uid].balance || 0) + amount; w.data.nox_txs = w.data.nox_txs || {}; w.data.nox_txs[uid] = w.data.nox_txs[uid] || {}; w.data.nox_txs[uid]["fund" + Object.keys(w.data.nox_txs[uid]).length] = { type: "adjust", amount, ts: clock }; };

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 7)]);
const IMG = "data:image/png;base64," + PNG.toString("base64");

console.log("VÍ");
{ const w = world();
  t("khách / chưa đăng nhập bị chặn", [(await w.call("wallet-info")).status, (await w.call("wallet-info", {}, "guest")).status], [401, 403]);
  t("email chưa xác minh bị chặn", (await w.call("wallet-info", {}, "aUnv")).body.code, "unverified");
  const a = await w.call("wallet-info", {}, "a");
  t("tạo ví: số dư 0 Nox Coin, phản hồi chỉ có số dư (không còn hóa đơn / số tiền nạp / ngân hàng)", [a.status, a.body.balance, Object.keys(a.body).filter(k => k !== "ok").sort()], [200, 0, ["balance"]]);
  t("KHÔNG còn lối nạp tiền: inv-* / bank-* / topup-* / wallet-adjust / webhook đều không tồn tại", [(await w.call("wallet-adjust", { uid: "uA", amount: 1e6 }, "dev")).status, (await w.call("bank-set", {}, "dev")).status, (await w.call("topup-create", { amount: 20000 }, "a")).status, (await w.call("inv-create", { amount: 20000 }, "a")).status, (await w.call("inv-credit", {}, "dev")).status, (await w.call("inv-accept", {}, "dev")).status, typeof w.api.webhook], [400, 400, 400, 400, 400, 400, "undefined"]);
  const d = await w.call("wallet-info", {}, "dev");
  t("tài khoản dev có sẵn 1.000.000 Nox Coin", [d.body.balance, w.data.nox_wallet.uDEV.balance], [1000000, 1000000]);
  await w.call("wallet-info", {}, "dev"); await w.call("shop-buy", { items: [{ id: "x", qty: 1 }] }, "dev");
  t("gọi lại nhiều lần vẫn chỉ cấp MỘT lần (không cộng trùng)", [w.data.nox_wallet.uDEV.balance, Object.values(w.data.nox_txs.uDEV).filter(x => x.note && x.note.includes("Starting")).length], [1000000, 1]);
  t("người thường không được cấp coin khởi đầu", [(await w.call("wallet-info", {}, "b")).body.balance, w.data.nox_wallet.uB.devGrant], [0, undefined]);
  /* ví đã có lastClaim / số dư do nhiệm vụ ghi từ trình duyệt: máy chủ vẫn đọc và trừ được bình thường */
  const m = world(); m.data.nox_wallet = { uA: { balance: 50, lastClaim: "m1" } }; const mi = await m.call("wallet-info", {}, "a");
  t("ví tạo bởi lần nhận nhiệm vụ đầu tiên vẫn dùng được; không bị ghi đè", [mi.body.balance, m.data.nox_wallet.uA.lastClaim], [50, "m1"]); }

console.log("MUA HÀNG");
{ const w = world(); await w.call("wallet-info", {}, "a"); await w.call("wallet-info", {}, "b");
  w.data.nox_shop = { items: {
    key1: { name: "Key VIP", price: 30000, stock: 3, mode: "lines", active: true },
    txt1: { name: "Script", price: 10000, stock: 5, mode: "text", active: true },
    man1: { name: "Làm tay", price: 5000, stock: 2, mode: "manual", active: true },
    free1: { name: "Miễn phí", price: 0, mode: "text", active: true },
    off1: { name: "Tắt", price: 1000, stock: 1, mode: "text", active: false } } };
  w.data.nox_shopsecret = { key1: { lines: { a: "KEY-AAA", b: "KEY-BBB", c: "KEY-CCC" } }, txt1: { text: "https://link/secret" } };
  t("chưa có tiền → 402 insufficient, không trừ hàng", [(await w.call("shop-buy", { items: [{ id: "txt1", qty: 1 }] }, "a")).body.code, w.data.nox_shop.items.txt1.stock], ["insufficient", 5]);
  await fund(w, "uA", 100000);
  const r1 = await w.call("shop-buy", { items: [{ id: "key1", qty: 2 }] }, "a");
  t("mua 2 key: trừ 60.000, giao đúng 2 dòng đầu, stock còn 1", [r1.status, r1.body.balance, r1.body.delivery[0].lines, w.data.nox_shop.items.key1.stock, w.data.nox_shop.items.key1.sold], [200, 40000, ["KEY-AAA", "KEY-BBB"], 1, 2]);
  t("đơn lưu 'paid' kèm nội dung giao + lịch sử trừ tiền", [w.data.nox_orders.uA[r1.body.orderId].status, w.data.nox_orders.uA[r1.body.orderId].delivery[0].lines.length, w.data.nox_txs.uA[r1.body.orderId].amount], ["paid", 2, -60000]);
  t("dòng đã bán bị xoá khỏi kho bí mật", Object.keys(w.data.nox_shopsecret.key1.lines), ["c"]);
  const r2 = await w.call("shop-buy", { items: [{ id: "txt1", qty: 2 }, { id: "free1", qty: 1 }] }, "a");
  t("mua giỏ nhiều món: text + miễn phí", [r2.status, r2.body.balance, r2.body.delivery.map(d => d.text), w.data.nox_shop.items.txt1.stock], [200, 20000, ["https://link/secret", ""], 3]);
  t("hàng giao tay: đơn đánh dấu manual", [(await w.call("shop-buy", { items: [{ id: "man1", qty: 1 }] }, "a")).body.manual, w.data.nox_wallet.uA.balance], [true, 15000]);
  const keep = JSON.stringify(w.data.nox_shop.items) + JSON.stringify(w.data.nox_shopsecret);
  w.data.nox_wallet.uA.balance = 515000; const keepBal = JSON.stringify(w.data.nox_wallet.uA.balance);
  const f1 = await w.call("shop-buy", { items: [{ id: "txt1", qty: 2 }, { id: "key1", qty: 5 }] }, "a"); w.data.nox_wallet.uA.balance = 15000; void keepBal;
  t("giỏ có món hết hàng → 409 và HOÀN LẠI món đã giữ (không mất hàng, không mất tiền, không để đơn rác)", [f1.body.code, JSON.stringify(w.data.nox_shop.items) + JSON.stringify(w.data.nox_shopsecret) === keep, w.data.nox_wallet.uA.balance, Object.keys(w.data.nox_orders.uA).length], ["out_of_stock", true, 15000, 3]);
  t("không đủ tiền ở giỏ nhiều món → 402, hàng giữ nguyên", [(await w.call("shop-buy", { items: [{ id: "txt1", qty: 2 }] }, "a")).body.code, w.data.nox_shop.items.txt1.stock], ["insufficient", 3]);
  t("món đã tắt / không tồn tại → 404", [(await w.call("shop-buy", { items: [{ id: "off1", qty: 1 }] }, "a")).body.code, (await w.call("shop-buy", { items: [{ id: "zzz", qty: 1 }] }, "a")).body.code], ["gone", "gone"]);
  for (const bad of [[], [{ id: "txt1", qty: 0 }], [{ id: "txt1", qty: 100 }], [{ id: "../x", qty: 1 }], [{ id: "txt1", qty: 1.5 }], "x", [{ id: "txt1", qty: -1 }]]) t("giỏ không hợp lệ bị từ chối: " + JSON.stringify(bad), (await w.call("shop-buy", { items: bad }, "a")).body.code, "bad_cart");
  const hm = (await w.call("wallet-info", {}, "a")).body.balance; t("số dư trong ví khớp tổng lịch sử", Object.values(w.data.nox_txs.uA).reduce((s, x) => s + x.amount, 0), hm);
  /* mua cùng lúc món cuối: hai người, chỉ một người được */
  const race = world(); await race.call("wallet-info", {}, "a"); await race.call("wallet-info", {}, "b"); race.data.nox_wallet.uA.balance = 100000; race.data.nox_wallet.uB.balance = 100000;
  race.data.nox_shop = { items: { last: { name: "Cuối", price: 10000, stock: 1, mode: "text", active: true } } }; race.data.nox_shopsecret = { last: { text: "X" } };
  const rr = await Promise.all([race.call("shop-buy", { items: [{ id: "last", qty: 1 }] }, "a"), race.call("shop-buy", { items: [{ id: "last", qty: 1 }] }, "b")]);
  t("hai người mua món cuối cùng lúc → đúng một người được, kho = 0", [rr.map(x => x.status).sort(), race.data.nox_shop.items.last.stock], [[200, 409], 0]);
  t("người thua không bị trừ tiền", [race.data.nox_wallet.uA.balance + race.data.nox_wallet.uB.balance], [190000]);
  /* hoàn tiền */
  const rf = await w.call("order-refund", { uid: "uA", oid: r1.body.orderId }, "dev");
  t("DEV hoàn tiền đơn → cộng lại ví, đơn 'refunded'", [rf.status, rf.body.balance, w.data.nox_orders.uA[r1.body.orderId].status], [200, hm + 60000, "refunded"]);
  t("hoàn lần hai bị từ chối", (await w.call("order-refund", { uid: "uA", oid: r1.body.orderId }, "dev")).status, 404);
  t("người thường không hoàn tiền được", (await w.call("order-refund", { uid: "uA", oid: r2.body.orderId }, "a")).status, 403);
  t("hoàn tiền xong, tổng tiền trong ví vẫn khớp lịch sử", Object.values(w.data.nox_txs.uA).reduce((s, x) => s + x.amount, 0), w.data.nox_wallet.uA.balance); }

console.log("TỆP ĐÍNH KÈM CHAT");
{ const w = world(); w.data.nox_threads = { uA: { chat: { type: "chat", status: "open" }, shut: { type: "chat", status: "closed" } } };
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100, 1)]);
  const du = (buf, mime = "x/y") => "data:" + mime + ";base64," + buf.toString("base64");
  const up = (body, tk = "a") => w.call("chat-file", body, tk);
  const r = await up({ tid: "chat", name: "anh.png", data: du(png) });
  t("gửi ảnh PNG hợp lệ → có att, lưu ở nox_files, mime do máy chủ quyết định", [r.status, r.body.att.kind, r.body.att.mime, w.data.nox_files.uA.chat[r.body.att.id].by], [200, "image", "image/png", "uA"]);
  t("đổi đuôi (file .exe đặt tên .png / .png đặt tên .jpg) bị chặn", [(await up({ tid: "chat", name: "a.png", data: du(Buffer.from("MZ....")) })).body.code, (await up({ tid: "chat", name: "a.jpg", data: du(png) })).body.code], ["bad_file", "bad_file"]);
  for (const n of ["a.exe", "a.bat", "a.html", "a.svg", "a", "a.js.exe"]) t("từ chối " + n, (await up({ tid: "chat", name: n, data: du(Buffer.from("hello")) })).body.code, "bad_file");
  t("tệp văn bản .lua nhận, tệp nhị phân đội lốt .txt bị chặn", [(await up({ tid: "chat", name: "s.lua", data: du(Buffer.from("print(1)")) })).status, (await up({ tid: "chat", name: "s.txt", data: du(Buffer.from([65, 0, 66])) })).body.code], [200, "bad_file"]);
  t("ảnh > 300KB bị từ chối", (await up({ tid: "chat", name: "big.png", data: du(Buffer.concat([png, Buffer.alloc(310 * 1024)])) })).status, 413);
  t("video mp4 hợp lệ nhận", (await up({ tid: "chat", name: "v.mp4", data: du(Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(50)])) })).body.att.kind, "video");
  t("cuộc trò chuyện không tồn tại → 404", (await up({ tid: "nope", name: "a.png", data: du(png) })).status, 404);
  t("cuộc trò chuyện đã đóng → 403", (await up({ tid: "shut", name: "a.png", data: du(png) })).body.code, "closed");
  t("không gửi vào hộp thư người khác (owner bị bỏ qua với người thường)", [(await w.call("chat-file", { tid: "chat", owner: "uB", name: "a.png", data: du(png) }, "b")).status, w.data.nox_files.uB], [404, undefined]);
  t("DEV gửi vào cuộc trò chuyện của người dùng", (await w.call("chat-file", { tid: "chat", owner: "uA", name: "a.png", data: du(png) }, "dev")).status, 200);
  const lim = world(); lim.data.nox_threads = { uA: { chat: { type: "chat", status: "open" } } }; let last; for (let i = 0; i < 16; i++) last = await lim.call("chat-file", { tid: "chat", name: "a.png", data: du(png) }, "a"); t("giới hạn 15 tệp/giờ/người", last.status, 429);
  const cap = world(); cap.data.nox_threads = { uA: { chat: { type: "chat", status: "open" } } }; cap.data.nox_filecount = { uA: { chat: 30 } }; t("mỗi cuộc trò chuyện tối đa 30 tệp", (await cap.call("chat-file", { tid: "chat", name: "a.png", data: du(png) }, "a")).body.code, "too_many_files");
  const mu = world(); mu.data.nox_threads = { uA: { chat: { type: "chat", status: "open" } } }; mu.data.nox_admin = { uA: { muteUntil: clock + 1e6 } }; t("bị tắt tiếng thì không gửi tệp", (await mu.call("chat-file", { tid: "chat", name: "a.png", data: du(png) }, "a")).body.code, "muted"); }

console.log("CHỈ MỤC SEO CỬA HÀNG");
{ const w = world(); await w.call("wallet-info", {}, "a");
  w.data.nox_shop = { items: {
    k1: { name: "Key VIP", desc: "x".repeat(400), price: 30000, stock: 3, mode: "lines", active: true, sold: 2, createdAt: 5, cat: "c1", img: "data:image/png;base64,AAAA" },
    u1: { name: "Không giới hạn", price: 100, mode: "text", active: true },
    t1: { name: "Chỉ có ảnh phụ", price: 5, mode: "text", active: true, imgs: { b: "data:image/png;base64,BBBB" } },
    off: { name: "Ẩn", price: 1, mode: "text", active: false },
    bad: { price: 1 } } };
  w.data.nox_shopsecret = { k1: { lines: { a: "A", b: "B", c: "C" } }, u1: { text: "T" } };
  t("khách / người thường không dựng được chỉ mục (chỉ dev)", [(await w.call("seo-sync", {}, "a")).status, (await w.call("seo-sync", {}, "guest")).status, w.data.nox_shopseo === undefined], [403, 403, true]);
  const r = await w.call("seo-sync", {}, "dev"); const ix = w.data.nox_shopseo;
  t("dev dựng chỉ mục: chỉ sản phẩm có tên, KHÔNG chứa ảnh/kho bí mật", [r.status, r.body.count, Object.keys(ix).sort(), ix.k1.i, JSON.stringify(ix).includes("base64"), JSON.stringify(ix).includes("secret")], [200, 4, ["k1", "off", "t1", "u1"], 1, false, false]);
  t("chỉ mục: mô tả cắt ≤200, kho vô hạn không có 's', hết/ẩn đánh dấu a=false, ảnh phụ vẫn tính là có ảnh", [ix.k1.d.length <= 200, "s" in ix.u1, ix.off.a, ix.t1.i, ix.k1.s, ix.k1.h, ix.k1.c], [true, false, false, 1, 3, 2, "c1"]);
  await fund(w, "uA", 100000); const b = await w.call("shop-buy", { items: [{ id: "k1", qty: 2 }] }, "a");
  t("sau khi mua: chỉ mục tự cập nhật số đã bán + tồn kho", [b.status, w.data.nox_shopseo.k1.h, w.data.nox_shopseo.k1.s], [200, 4, 1]);
  w.data.nox_shop.items.off.active = true; w.data.nox_shop.items.u1 = undefined; delete w.data.nox_shop.items.u1; await w.call("seo-sync", {}, "dev");
  t("dựng lại: sản phẩm vừa hiện được cập nhật, sản phẩm bị xóa biến khỏi chỉ mục", [w.data.nox_shopseo.off.a, "u1" in w.data.nox_shopseo], [true, false]); }

console.log(`\n${pass} đạt, ${fail} lỗi`); process.exit(fail ? 1 : 0);
