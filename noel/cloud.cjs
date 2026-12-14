const { getApp } = require("firebase-admin/app");
const { createHash, randomBytes } = require("node:crypto");
const { firebaseConfig } = require("./config.cjs");
const { check, initial } = require("./core.cjs");
const hash = (x) => createHash("sha256").update(x).digest("hex");
async function request(path, method = "GET", data, extra = {}) {
  const token = await getApp().options.credential.getAccessToken();
  const r = await fetch(
    firebaseConfig.databaseURL + "/nx_payos_v2/" + path + ".json",
    {
      method,
      headers: {
        Authorization: "Bearer " + token.access_token,
        "Content-Type": "application/json",
        ...extra,
      },
      body: data === undefined ? undefined : JSON.stringify(data),
      signal: AbortSignal.timeout(10000),
    },
  );
  check(r.ok || r.status === 412, "Firebase chưa sẵn sàng.", 503);
  return r;
}
function cloud(box, receiver) {
  async function read() {
    check(box, "Thiếu INVENTORY_KEY.", 503);
    const r = await request("shop", "GET", undefined, {
      "X-Firebase-ETag": "true",
    });
    const v = await r.json(),
      s =
        v === null
          ? initial(Number(process.env.MAX_DEPOSIT || 50000000))
          : box.open(v, "nx_payos_v2");
    s.settings.receiver = receiver;
    return { s, tag: r.headers.get("etag") };
  }
  return {
    get: async () => (await read()).s,
    async run(fn) {
      for (let i = 0; i < 7; i++) {
        const { s, tag } = await read();
        check(tag, "Không thể khóa bản ghi.", 503);
        const result = fn(s);
        check(!result?.then);
        const r = await request("shop", "PUT", box.seal(s, "nx_payos_v2"), {
          "if-match": tag,
        });
        if (r.ok) return result;
      }
      check(false, "Hệ thống đang bận, thử lại sau.", 503);
    },
  };
}
const secure = process.env.APP_URL?.startsWith("https://"),
  name = secure ? "__Host-nx" : "nx_local",
  ttl = 90 * 86400;
const cookie = (req) =>
  (req.headers.cookie || "")
    .split(/;\s*/)
    .find((c) => c.startsWith(name + "="))
    ?.slice(name.length + 1) || "";
const path = (req) => "sessions/" + hash(cookie(req));
function set(res, v) {
  res.setHeader(
    "Set-Cookie",
    name +
      "=" +
      v +
      "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
      (v ? ttl : 0) +
      (secure ? "; Secure" : ""),
  );
}
const sessions = {
  async issue(req, res, t) {
    if (cookie(req)) await this.end(req, res);
    const v = randomBytes(32).toString("hex");
    await request("sessions/" + hash(v), "PUT", {
      uid: t.uid,
      login: t.auth_time,
      exp: Date.now() + ttl * 1000,
    });
    set(res, v);
  },
  async require(req, res, t) {
    check(cookie(req), "Cần đăng nhập.", 401);
    const r = await request(path(req), "GET", undefined, {
        "X-Firebase-ETag": "true",
      }),
      s = await r.json();
    check(
      s && s.uid === t.uid && s.login === t.auth_time && s.exp > Date.now(),
      "Phiên đã hết hạn.",
      401,
    );
    if (
      s.exp < Date.now() + (ttl - 86400) * 1000 &&
      (
        await request(
          path(req),
          "PUT",
          { ...s, exp: Date.now() + ttl * 1000 },
          { "if-match": r.headers.get("etag") },
        )
      ).ok
    )
      set(res, cookie(req));
  },
  async end(req, res) {
    await request(path(req), "DELETE");
    set(res, "");
  },
};
async function media(id, buffer) {
  check(/^[a-f0-9-]{36}$/.test(id));
  const r = await request(
    "media/" + id,
    buffer ? "PUT" : "GET",
    buffer?.toString("base64"),
  );
  check(r.ok,"Không thể lưu hoặc đọc tệp.",503);
  if (!buffer) {
    const data = await r.json();
    check(data, "Không có ảnh", 404);
    return Buffer.from(data, "base64");
  }
}

module.exports = { cloud, sessions, media, request };

