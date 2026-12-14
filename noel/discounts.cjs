// All decisions are made against the encrypted shop snapshot, inside the
// same conditional write as purchase, inventory and ledger movements.
module.exports = function discounts(check) {
  const number = (n, min, max) =>
    Number.isSafeInteger(n) && n >= min && n <= max;
  function normalize(raw) {
    check(
      typeof raw === "string" && /^[A-Za-z0-9_-]{3,32}$/.test(raw.trim()),
      "Mã gồm 3–32 chữ cái, số, dấu gạch ngang hoặc gạch dưới.",
    );
    return raw.trim().toUpperCase();
  }
  function upsert(s, ctx, b, now) {
    check(ctx.owner && ctx.admin, "Chỉ DEV được tạo hoặc sửa mã.", 403);
    const code = normalize(b.code);
    const promos = (s.promos ??= []);
    const prev = promos.find((c) => c.code === code);
    if (prev)
      check(
        b.revision === prev.revision,
        "Mã đã tồn tại hoặc vừa được cập nhật. Tải lại danh sách để sửa.",
        409,
      );
    else check(b.revision === 0, "Không tìm thấy mã.", 404);
    check(
      ["vnd", "percent"].includes(b.kind) &&
        number(b.value, 1, b.kind === "vnd" ? 9999999999999 : 100),
      "Nhập mức giảm bằng đồng hoặc từ 1 đến 100%.",
    );
    check(
      number(b.limit, Math.max(1, prev?.uses || 0), 1000000),
      "Số lượt tối đa phải từ 1 đến 1.000.000 và không nhỏ hơn số lượt đã dùng.",
    );
    check(
      number(b.minimum, 0, 9999999999999),
      "Kiểm tra giá trị đơn tối thiểu.",
    );
    const day = 86400000;
    const days = b.days;
    if (days !== undefined) check(number(days,1,365),"Chọn từ 1 đến 365 ngày.");
    const expires = days !== undefined ? now + days * day : b.expires;
    const unchanged = prev && expires === prev.expires;
    check(typeof b.enabled === "boolean" &&
      ((unchanged && !b.enabled) || (number(expires, now + 1, now + 365*day) || (unchanged && expires > now))),
      "Đặt hạn dùng trong 365 ngày tới trước khi bật mã.");
    const ipLimit = b.ipLimit ?? prev?.ipLimit ?? 0;
    check(number(ipLimit,0,100),"Giới hạn mỗi IP từ 0 đến 100.");
    if (!ipLimit && prev?.ipLimit) {
      s.promoNetworks = (s.promoNetworks || []).filter(x=>x.code!==code);
    }
    const fields = {
      code,
      kind: b.kind,
      value: b.value,
      limit: b.limit,
      minimum: b.minimum,
      enabled: b.enabled,
      expires, ipLimit,
      revision: (prev?.revision || 0) + 1,
      updated: now,
    };
    if (prev) Object.assign(prev, fields);
    else promos.unshift({ ...fields, uses: 0, created: now });
    return code;
  }
  function available(s, ctx, raw, now) {
    const uid = ctx.uid;
    const code = normalize(raw);
    const c = s.promos?.find((x) => x.code === code);
    check(c?.enabled, "Mã không đúng hoặc đã tạm ngừng.", 409);
    check(!c.expires || now < c.expires, "Mã đã hết hạn.", 409);

    check(
      !s.orders.some((o) => o.uid === uid && o.coupon === code),
      "Mã đã được sử dụng. Tài khoản đã dùng mã này.",
      409,
    );
    if (c.ipLimit) {
      const tag = ctx.networkTag?.(code);
      check(tag, "Không kiểm tra được mạng. Vui lòng thử lại.",503);
      const used = s.promoNetworks?.find(x=>x.code===code && x.tag===tag);
      check(!used || used.count < c.ipLimit, "Mã đã được sử dụng trên mạng này.",409);
    }
    check(c.uses < c.limit, "Mã đã hết lượt sử dụng.", 409);
    return c;
  }
  function quote(s, ctx, p, raw, now) {
    const promo = available(s, ctx, raw, now);
    check(
      p.price >= promo.minimum,
      "Mã áp dụng cho đơn từ " + promo.minimum.toLocaleString("vi-VN") + "đ.",
      409,
    );
    const discount = Math.min(
      p.price,
      promo.kind === "percent"
        ? Math.floor((p.price * promo.value) / 100)
        : promo.value,
    );
    check(discount > 0, "Mã không làm giảm giá đơn hàng này.", 409);
    return {
      code: promo.code,
      price: p.price,
      discount,
      total: p.price - discount,
      revision: promo.revision,
    };
  }
  function redeem(s, ctx, code, now) {
    const promo = s.promos.find(c=>c.code===code);
    promo.uses++;
    // Never put network tags into the customer order or the public snapshot.
    const active = new Set(s.promos.filter(c=>c.ipLimit && c.expires>now).map(c=>c.code));
    s.promoNetworks = (s.promoNetworks || []).filter(x=>active.has(x.code));
    if (!promo.ipLimit) return;
    const tag = ctx.networkTag(code);
    const entry = s.promoNetworks.find(x=>x.code===code && x.tag===tag);
    if (entry) entry.count++;
    else s.promoNetworks.push({code,tag,count:1});
  }
  return { upsert, available, quote, redeem };
};
