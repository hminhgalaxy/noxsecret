const { check } = require("./core.cjs");
const { randomUUID, createHash } = require("node:crypto");
const sharp = require("sharp");
const portraitPath = (uid, id) =>
  "portraits/" + createHash("sha256").update(uid).digest("hex") + "/" + id;
async function portrait(input, uid, box, request, cover=false,keepFrame=false,checkMedia) {
  check(
    typeof input === "string" &&
      input.length <= 2100000 &&
      /^[A-Za-z0-9+/]+={0,2}$/.test(input),
    "Ảnh không hợp lệ.",
  );
  let bytes;
  try {
    const img = sharp(Buffer.from(input, "base64"), {
      animated:true,limitInputPixels: 24000000,
      failOn: "error",
    });
    const meta = await img.metadata();
    check(["jpeg", "png", "webp","gif"].includes(meta.format) && (meta.pages||1)<=100);
    if((meta.pages||1)===1)img.rotate();
    const size=cover?1440:960;
    bytes = await (keepFrame?img.resize(size,size,{fit:"inside",withoutEnlargement:true}):img.resize(cover?960:384,cover?300:384,{fit:"cover"}))
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    check(false, "Hãy chọn ảnh JPG, PNG, WebP hoặc GIF nhỏ hơn.");
  }
  check(bytes.length <= 1800000, "Ảnh quá lớn.");
  if(checkMedia)await checkMedia(bytes);
  const id = randomUUID(),
    path = portraitPath(uid, id);
  const r = await request(
    path,
    "PUT",
    box.seal(bytes.toString("base64"), path),
  );
  check(r.ok, "Không lưu được ảnh.", 503);
  return id;
}
async function readPortrait(user, box, request) {
  check(/^[a-f0-9-]{36}$/.test(user.portraitId || ""), "Chưa có ảnh.", 404);
  const path = portraitPath(user.uid, user.portraitId);
  const data = await (await request(path)).json();
  check(data, "Ảnh không còn khả dụng.", 404);
  return { image: box.open(data, path), id: user.portraitId };
}
function summary(s, ctx, now = Date.now()) {
  check(ctx.admin || ctx.editor, "Chỉ dành cho quản trị viên.", 403);
  const stock = s.items.filter((p) => p.status === "sale");
  const posts = (s.posts || []).filter((p) => !p.hidden);
  const result = {
    stock: stock.length,
    posts: posts.length,
    at: now,
    recent: [
      ...posts.map((p) => ({ at: p.at, title: p.title, kind: "Bài viết" })),
      ...stock.map((p) => ({ at: p.at, title: p.name, kind: "Sản phẩm" })),
    ].filter((p) => p.at),
  };
  if (ctx.admin) {
    const paid = s.orders.filter((o) => o.status === "paid");
    Object.assign(result, {
      online: s.users.filter(
        (u) => u.lastSeen >= now - 90000 && !(u.lastLogout >= u.lastSeen),
      ).length,
      members: s.users.length,
      sales: paid.length,
      revenue: paid.reduce((sum, o) => sum + o.price, 0),
      pending: s.deposits.filter(
        (d) =>
          d.status === "review" || (d.status === "pending" && d.expires > now),
      ).length,
    });
    result.recent.push(
      ...s.ledger
        .slice(0, 6)
        .map((x) => ({ at: x.at, title: x.ref, kind: x.type, delta: x.delta })),
    );
  }
  result.recent.sort((a, b) => b.at - a.at);
  result.recent = result.recent.slice(0, 5);
  return result;
}
function notices(s, u) {
  const entries = (s.posts || [])
    .filter((p) => !p.hidden)
    .map((p) => ({ kind: "post", at: p.at, label: p.title }));
  if (u) {
    for (const x of s.ledger)
      if (x.uid === u.uid)
        entries.push({ kind: x.type, at: x.at, amount: x.delta, label: x.ref });
    for (const x of s.deposits)
      if (x.uid === u.uid && x.status === "rejected")
        entries.push({
          kind: "rejected",
          at: x.resolved || x.at,
          amount: x.amount,
          label: x.id,
        });
  }
  return {
    entries: entries.sort((a, b) => b.at - a.at).slice(0, 50),
    readAt: u?.readAt || 0,
  };
}
module.exports = { portrait, readPortrait, summary, notices };
