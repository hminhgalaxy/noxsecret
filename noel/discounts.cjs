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
    check(
      typeof b.enabled === "boolean" &&
        (b.expires === 0 ||
          number(b.expires, b.enabled ? now + 1 : 1, 8640000000000000)),
      "Hạn dùng phải ở tương lai hoặc để trống.",
    );
    const fields = {
      code,
      kind: b.kind,
      value: b.value,
      limit: b.limit,
      minimum: b.minimum,
      enabled: b.enabled,
      expires: b.expires,
      revision: (prev?.revision || 0) + 1,
      updated: now,
    };
    if (prev) Object.assign(prev, fields);
    else promos.unshift({ ...fields, uses: 0, created: now });
    return code;
  }
  function available(s, uid, raw, now) {
    const code = normalize(raw);
    const c = s.promos?.find((x) => x.code === code);
    check(c?.enabled, "Mã không đúng hoặc đã tạm ngừng.", 409);
    check(!c.expires || now < c.expires, "Mã đã hết hạn.", 409);
    check(c.uses < c.limit, "Mã đã hết lượt sử dụng.", 409);
    check(
      !s.orders.some((o) => o.uid === uid && o.coupon === code),
      "Tài khoản đã dùng mã này.",
      409,
    );
    return c;
  }
  function quote(s, ctx, p, raw, now) {
    const promo = available(s, ctx.uid, raw, now);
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
  return { upsert, available, quote };
};
