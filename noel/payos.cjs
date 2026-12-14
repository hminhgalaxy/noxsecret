const { PayOS } = require("@payos/node");
const qr = require("qrcode-generator");
const { check, action, view } = require("./core.cjs");
const {
  PAYOS_CLIENT_ID: rawClientId,
  PAYOS_API_KEY: rawApiKey,
  PAYOS_CHECKSUM_KEY: rawChecksumKey,
  PAYOS_ACCOUNT_NUMBER: rawAccount,
  PAYOS_BIN: rawBank,
} = process.env;
const trim = value => typeof value === "string" ? value.trim() : "";
const digits = value => {
  if (Number.isSafeInteger(value) && value >= 0) value = String(value);
  return trim(value).replace(/\s/g, "");
};
const clientId = trim(rawClientId), apiKey = trim(rawApiKey), checksumKey = trim(rawChecksumKey);
const account = digits(rawAccount), bank = digits(rawBank);
const client =
  clientId && apiKey && checksumKey
    ? new PayOS({ clientId, apiKey, checksumKey, maxRetries: 0, timeout: 9000 })
    : null;
const receiver =
  client && /^\d{1,34}$/.test(account) && /^\d{6}$/.test(bank) ? { account, bank, owner: "payOS" } : null;
// VietQR Pro for MB uses a distinct virtual account per order. Before accepting
// one, independently verify the configured settlement account on the same
// authenticated payOS channel and confirm the existing canonical webhook URL.
// The short in-memory cache avoids repeated validation webhooks during bursts.
const channelCache = new WeakMap();
const accountId = value => /^[A-Za-z0-9-]{1,34}$/.test(digits(value)) ? digits(value) : "";
const normName = value => typeof value === "string" && value.length <= 160
  ? value.normalize("NFKD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "D").trim().replace(/\s+/g, " ").toUpperCase()
  : "";
async function verifiedChannel(provider, origin) {
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin)) return null;
  const webhookUrl = origin + "/api/payos-webhook";
  const cached = channelCache.get(provider);
  if (cached?.url === webhookUrl && cached.until > Date.now()) return cached.promise;
  const promise = Promise.resolve().then(async () => {
    const channel = await provider.webhooks.confirm(webhookUrl);
    if (channel?.webhookUrl !== webhookUrl ||
        digits(channel.accountNumber) !== receiver.account ||
        !normName(channel.accountName)) {
      console.warn("PayOS settlement account verification rejected");
      return null;
    }
    console.info("PayOS settlement account verified for VietQR Pro");
    return { name: normName(channel.accountName) };
  }).catch(() => {
    console.warn("PayOS settlement account verification unavailable");
    return null;
  });
  channelCache.set(provider, { url: webhookUrl, until: Date.now() + 60000, promise });
  return promise;
}
function matchingRecipient(recipient, data) {
  if (!recipient || !data) return false;
  const actual = accountId(data.accountNumber);
  const virtual = accountId(data.virtualAccountNumber);
  if (digits(data.virtualAccountNumber) && !virtual) return false;
  if (!recipient.settlementAccount) return actual === recipient.account;
  // A VA must match the exact per-order account, either as the direct account
  // or in payOS' explicit virtualAccountNumber field alongside the pinned base.
  return (actual === recipient.account && (!virtual || virtual === recipient.account)) ||
    (actual === recipient.settlementAccount && virtual === recipient.account);
}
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
    let p, failure = "", orderReceiver = receiver;
    try {
      p = await provider.paymentRequests.create({
        orderCode: d.orderCode,
        amount: d.amount,
        description: d.description,
        returnUrl: url,
        cancelUrl: url,
        expiredAt: Math.floor(d.expires / 1000),
      });
    } catch (err) {
      const status = Number.isInteger(err?.status) && err.status >= 100 && err.status <= 599 ? err.status : null;
      const code = typeof err?.code === "string" && /^\d{2,4}$/.test(err.code) ? err.code : null;
      const signatureError = err?.constructor?.name === "InvalidSignatureError";
      const description = typeof err?.desc === "string" ? err.desc.toLowerCase() : "";
      const hasSignatureError = signatureError || /signature|chữ ký|checksum|mã kiểm tra/.test(description);
      failure = hasSignatureError ? "PAYOS_SIGNATURE"
        : status === 401 || status === 403 ? "PAYOS_AUTH"
        : status === 429 ? "PAYOS_RATE_LIMIT"
        : "PAYOS_API" + (status ? "_" + status : "") + (code ? "_" + code : "");
      console.warn("PayOS create rejected", { failure, status, code });
    }
    if (!failure) {
      if (!p) failure = "PAYOS_EMPTY";
      else if (p.amount !== d.amount) failure = "PAYOS_AMOUNT";
      else if (p.orderCode !== d.orderCode) failure = "PAYOS_ORDER";
      else if (digits(p.bin) !== receiver.bank) failure = "PAYOS_BANK";
      else if (p.currency !== "VND") failure = "PAYOS_CURRENCY";
      else if (!p.paymentLinkId || !p.description || !p.qrCode || !/^https:\/\/(?:[\w-]+\.)*payos\.vn\//.test(p.checkoutUrl)) failure = "PAYOS_RESPONSE";
      else if (digits(p.accountNumber) !== receiver.account) {
        const virtualAccount = accountId(p.accountNumber);
        if (receiver.bank !== "970422" || !virtualAccount || !normName(p.accountName) || p.status !== "PENDING") {
          failure = "PAYOS_ACCOUNT";
        } else {
          const channel = await verifiedChannel(provider, origin);
          if (!channel || channel.name !== normName(p.accountName)) failure = "PAYOS_CHANNEL";
          else orderReceiver = { ...receiver, account: virtualAccount, settlementAccount: receiver.account };
        }
      }
    }
    if (failure) {
      const messages = {
        PAYOS_SIGNATURE: "payOS không xác minh được chữ ký. Kiểm tra Checksum Key cùng kênh thanh toán.",
        PAYOS_AUTH: "payOS từ chối xác thực. Kiểm tra Client ID và API Key cùng kênh thanh toán.",
        PAYOS_CHANNEL: "Chưa xác minh được tài khoản gốc của kênh VietQR Pro. Liên hệ DEV, không chuyển tiền.",
        PAYOS_ACCOUNT: "Tài khoản nhận do payOS trả về không khớp cấu hình. Liên hệ DEV để đối chiếu.",
        PAYOS_BANK: "Mã ngân hàng nhận của payOS không khớp cấu hình. Liên hệ DEV để đối chiếu.",
        PAYOS_RATE_LIMIT: "payOS đang giới hạn yêu cầu. Vui lòng thử lại sau.",
      };
      const message = (messages[failure] || "payOS chưa tạo được mã QR. Liên hệ DEV để kiểm tra.") + " [" + failure + "]";
      // Never expose an unverified recipient or the raw payOS response to customers.
      // Only the UID-pinned, verified DEV may see the returned account for reconciliation.
      let devHint = "";
      if (failure === "PAYOS_ACCOUNT" || failure === "PAYOS_BANK" || failure === "PAYOS_CHANNEL") {
        const cleanAccount = (v) => /^[A-Za-z0-9-]{1,34}$/.test(digits(v)) ? digits(v) : "";
        const cleanBank = (v) => /^\d{6}$/.test(digits(v)) ? digits(v) : "";
        const returnedAccount = cleanAccount(p?.accountNumber);
        const returnedBank = cleanBank(p?.bin);
        const mask = (v) => v ? "****" + v.slice(-4) + " (" + v.length + " ký tự)" : "không hợp lệ";
        console.warn("PayOS recipient mismatch", {
          failure, configuredAccount: mask(receiver.account), returnedAccount: mask(returnedAccount),
          configuredBank: receiver.bank, returnedBank: returnedBank || "invalid",
        });
        if (ctx.owner === true && ctx.admin === true) {
          devHint = " DEV: cấu hình " + receiver.bank + "/" + receiver.account +
            "; payOS " + (returnedBank || "?") + "/" + (returnedAccount || "không hợp lệ") +
            ". Chỉ đối chiếu trong kênh payOS, không chuyển tiền.";
        }
      } else {
        console.warn("PayOS create validation", failure);
      }
      await store.run((s) => {
        const item = s.deposits.find((x) => x.id === d.id);
        if (item && !item.link) {
          item.status = "review";
          item.reason = message;
        }
      });
      check(false, message + devHint, 502);
    }
    await store.run((s) => {
      const item = s.deposits.find((x) => x.id === d.id);
      check(item.status === "pending" && !item.link, "Lệnh đã thay đổi.", 409);
      Object.assign(item, {
        link: p.paymentLinkId,
        checkout: p.checkoutUrl,
        description: p.description,
        qrCode: p.qrCode,
        receiver: { ...orderReceiver, owner: p.accountName },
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
    matchingRecipient(item.receiver, w) &&
    /^[A-Z0-9._/-]{1,80}$/.test(tx) &&
    p.transactions?.some(
      (t) =>
        t.reference === w.reference &&
        t.amount === item.amount &&
        t.description === w.description &&
        (!item.receiver.settlementAccount || matchingRecipient(item.receiver, t)),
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

