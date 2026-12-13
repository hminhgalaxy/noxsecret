const { PayOS } = require("@payos/node");
const qr = require("qrcode-generator");
const { check, action, view } = require("./core.cjs");
const {
  PAYOS_CLIENT_ID: clientId,
  PAYOS_API_KEY: apiKey,
  PAYOS_CHECKSUM_KEY: checksumKey,
  PAYOS_ACCOUNT_NUMBER: account,
  PAYOS_BIN: bank,
} = process.env;
const client =
  clientId && apiKey && checksumKey
    ? new PayOS({ clientId, apiKey, checksumKey, maxRetries: 0, timeout: 9000 })
    : null;
const receiver =
  client && account && bank ? { account, bank, owner: "payOS" } : null;
qr.stringToBytes = (s) => Array.from(new TextEncoder().encode(s));
function image(d) {
  check(d.link && d.qrCode, "Chưa có QR hợp lệ.", 409);
  const q = qr(0, "M");
  q.addData(d.qrCode, "Byte");
  q.make();
  return { url: q.createDataURL(8, 32), checkout: d.checkout };
}
async function create(store, ctx, b, origin, provider = client) {
  check(provider && receiver, "Chưa cấu hình payOS.", 503);
  const d = await store.run((s) => {
    const result = action(s, ctx, "deposit", b),
      d = s.deposits.find((x) => x.id === result.id);
    if (!d.orderCode) {
      s.sequence = Math.max(Date.now(), (s.sequence || 0) + 1);
      d.orderCode = s.sequence;
      d.description = "N" + d.id.slice(-8);
    }
    return d;
  });
  if (!d.link) {
    check(
      d.status === "pending" && Date.now() < d.expires,
      "Lệnh không khả dụng.",
      409,
    );
    const url = origin + "/noel/nap-tien";
    const p = await provider.paymentRequests
      .create({
        orderCode: d.orderCode,
        amount: d.amount,
        description: d.description,
        returnUrl: url,
        cancelUrl: url,
        expiredAt: Math.floor(d.expires / 1000),
      })
      .catch(() => null);
    if (
      !p ||
      p.amount !== d.amount ||
      p.orderCode !== d.orderCode ||
      p.accountNumber !== receiver.account ||
      p.bin !== receiver.bank ||
      p.currency !== "VND" ||
      !p.paymentLinkId ||
      !p.description ||
      !p.qrCode ||
      !/^https:\/\/(?:[\w-]+\.)*payos\.vn\//.test(p.checkoutUrl)
    ) {
      await store.run((s) => {
        const item = s.deposits.find((x) => x.id === d.id);
        if (!item.link) {
          item.status = "review";
          item.reason = "Không tạo được QR hoặc sai cấu hình người nhận.";
        }
      });
      check(
        false,
        "Không tạo được QR. Kiểm tra kênh payOS và tài khoản nhận.",
        502,
      );
    }
    await store.run((s) => {
      const item = s.deposits.find((x) => x.id === d.id);
      check(item.status === "pending" && !item.link, "Lệnh đã thay đổi.", 409);
      Object.assign(item, {
        link: p.paymentLinkId,
        checkout: p.checkoutUrl,
        description: p.description,
        qrCode: p.qrCode,
        receiver: { ...receiver, owner: p.accountName },
      });
    });
  }
  return { result: { id: d.id }, state: view(await store.get(), ctx) };
}
async function webhook(store, event, provider = client) {
  check(provider, "Chưa bật payOS.", 503);
  const w = await provider.webhooks.verify(event).catch(() => null);
  check(w, "Chữ ký không hợp lệ.", 400);
  if (event.success !== true || event.code !== "00" || w.code !== "00") return;
  const item = (await store.get()).deposits.find(
    (x) => x.orderCode === w.orderCode,
  );
  if (!item || item.status === "approved" || item.status === "rejected") return;
  check(item.link, "Chờ khởi tạo lệnh.", 503);
  if (item.link !== w.paymentLinkId) return;
  const p = await provider.paymentRequests.get(item.orderCode);
  const tx = String(w.reference || "")
    .trim()
    .toUpperCase();
  const valid =
    p.id === item.link &&
    p.orderCode === item.orderCode &&
    p.status === "PAID" &&
    p.amount === item.amount &&
    p.amountPaid === item.amount &&
    p.amountRemaining === 0 &&
    w.amount === item.amount &&
    w.currency === "VND" &&
    w.accountNumber === item.receiver.account &&
    /^[A-Z0-9._/-]{1,80}$/.test(tx) &&
    p.transactions?.some(
      (t) =>
        t.reference === w.reference &&
        t.amount === item.amount &&
        t.description === w.description,
    ) &&
    String(w.description)
      .toUpperCase()
      .includes(item.description.toUpperCase());
  await store.run((s) => {
    const d = s.deposits.find((x) => x.id === item.id);
    if (!d || !["pending", "review"].includes(d.status) || d.link !== item.link)
      return;
    const now = Date.now(),
      u = s.users.find((x) => x.uid === d.uid);
    if (!valid || now > d.expires || s.deposits.some((x) => x.tx === tx)) {
      d.status = "review";
      d.reason = "payOS cần đối chiếu thủ công";
      s.audit.unshift({
        uid: "payOS",
        id: d.id,
        at: now,
        op: "approve",
        result: "review",
      });
      return;
    }
    check(
      u &&
        Number.isSafeInteger(u.balance + d.amount) &&
        u.balance + d.amount <= 9999999999999,
      "Kiểm tra hạn mức.",
      409,
    );
    Object.assign(d, {
      status: "approved",
      actor: "payOS",
      resolved: now,
      tx,
      reason: "",
    });
    s.ledger.unshift({
      uid: u.uid,
      before: u.balance,
      after: u.balance + d.amount,
      delta: d.amount,
      type: "deposit",
      ref: d.id,
      note: "payOS",
      at: now,
      actor: "payOS",
    });
    u.balance += d.amount;
    s.audit.unshift({
      uid: "payOS",
      id: d.id,
      at: now,
      op: "approve",
      result: "ok",
    });
  });
}

module.exports = { client, receiver, image, create, webhook };
