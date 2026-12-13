const { createCipheriv, createDecipheriv, randomBytes } = require("node:crypto");
const { initial, check } = require("./core.cjs");
function vault(key) {
  check(key.length === 32, "Cần khóa 32 byte.");
  return {
    seal(value, id) {
      const iv = randomBytes(12),
        c = createCipheriv("aes-256-gcm", key, iv);
      c.setAAD(Buffer.from(id));
      const data = Buffer.concat([c.update(JSON.stringify(value)), c.final()]);
      return {
        iv: iv.toString("base64"),
        tag: c.getAuthTag().toString("base64"),
        data: data.toString("base64"),
      };
    },
    open({ iv, tag, data }, id) {
      const c = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
      c.setAAD(Buffer.from(id));
      c.setAuthTag(Buffer.from(tag, "base64"));
      return JSON.parse(
        Buffer.concat([
          c.update(Buffer.from(data, "base64")),
          c.final(),
        ]).toString(),
      );
    },
  };
}
async function captcha(token, action, secret, hostname, send = fetch) {
  check(
    secret &&
      typeof token === "string" &&
      token.length > 0 &&
      token.length <= 2048,
    "Chưa thể xác minh CAPTCHA.",
    403,
  );
  const ok = await send(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(8000),
    },
  )
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  check(
    ok?.success === true && ok.action === action && ok.hostname === hostname,
    "CAPTCHA không hợp lệ hoặc hết hạn.",
    403,
  );
}
function enabled(op) {
  check(op !== "webhook", "Chưa có nhà cung cấp đối soát.", 403);
}

module.exports = { vault, captcha, enabled };
