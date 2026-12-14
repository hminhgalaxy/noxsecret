import {
  firebaseConfig,
  TURNSTILE_SITEKEY,
  GOOGLE_CLIENT_ID,
} from "./config.js";
export const demo = false;
let auth,
  cap,
  scripts = {};
function script(src) {
  return (scripts[src] ??= new Promise((ok, fail) => {
    let el = document.createElement("script");
    if(src.startsWith("https://www.gstatic.com/")) el.async=false;
    el.src = src;
    const timer = setTimeout(() => {
      el.remove();
      delete scripts[src];
      fail(Error("Kết nối chậm. Hãy thử lại."));
    }, 15000);
    el.onload = () => {
      clearTimeout(timer);
      ok();
    };
    el.onerror = () => {
      clearTimeout(timer);
      el.remove();
      delete scripts[src];
      fail(Error("Không tải được dịch vụ đăng nhập."));
    };
    document.head.append(el);
  }));
}
let connecting;
function connect() {
  return (connecting ??= initialize().catch((err) => {
    connecting = null;
    throw err;
  }));
}
async function initialize() {
  await Promise.all(["app","auth"].map(name=>script("https://www.gstatic.com/firebasejs/11.10.0/firebase-"+name+"-compat.js")));
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  auth = firebase.auth();
  await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  await new Promise((resolve, reject) => {
    const unsubscribe = auth.onAuthStateChanged(() => {
      unsubscribe();
      resolve();
    }, reject);
  });
  return auth;
}
export function friendly(message) {
  return String(message || "Không thể thực hiện thao tác.")
    .replace(/\s*\[(?:PAYOS|NX)_[A-Z_0-9]+\]/g, "")
    .replace(/payOS|Firebase/gi, "hệ thống")
    .replace(/CAPTCHA|Turnstile/gi, "xác minh bảo mật")
    .replace(/INVENTORY_KEY|ADMIN_UID|API[_ ]KEY/gi, "cấu hình bảo mật");
}
let requests = 0;
export async function api(op, b = {}) {
  const visible = ![
    "ping",
    "chat-read",
    "chat-list",
    "payment-status",
    "dashboard",
    "notifications",
    "portrait",
  ].includes(op);
  if (visible) {
    requests++;
    document.body.classList.add("network-busy");
  }
  try {
    return await request(op, b);
  } finally {
    if (visible && !--requests) document.body.classList.remove("network-busy");
  }
}
async function request(op, b = {}) {
  const upload = ["upload","song"].includes(op),
    h = {};
  if (!upload) h["Content-Type"] = "application/json";
  else {h["Content-Type"]="application/octet-stream";h["X-File-Type"]=b.type;}
  if (auth?.currentUser && !["catalog", "register", "reset"].includes(op)) {
    h.Authorization = "Bearer " + (await auth.currentUser.getIdToken());
  }
  const r = await fetch("/api/noel?op=" + encodeURIComponent(op)+(op==="song"?"&name="+encodeURIComponent(b.name):""), {
    method: "POST",
    headers: h,
    body: upload ? b : JSON.stringify(b),
    cache: "no-store",
  });
  const data = await r.json().catch(() => {
    throw Error("Dịch vụ tạm thời không khả dụng.");
  });
  if (!r.ok) {
    if (r.status === 401) localStorage.removeItem("nx-signed");
    throw Object.assign(Error(friendly(data.error)), {
      expired: r.status === 401 && op !== "login",
    });
  }
  if (op === "logout") {
    localStorage.removeItem("nx-signed");

    await auth.signOut();
  }
  return data;
}
export async function init() {
  if (localStorage.getItem("nx-signed"))
    try {
      await connect();
      return await api("state");
    } catch (e) {
      if (e.expired) localStorage.removeItem("nx-signed");
      else throw e;
    }
  return api("catalog").catch(() => ({
    offline: true,
    settings: {},
    items: [],
    categories: [],
    posts: [],
    orders: [],
    deposits: [],
    ledger: [],
  }));
}
let widgetVersion = 0,
  identityService,
  googleCallback = null,
  resizeObserver,
  fallbackTimer;
export function endWidget() {
  ++widgetVersion;
  googleCallback = null;
  resizeObserver?.disconnect();
  clearTimeout(fallbackTimer);
  if (cap != null)
    try {
      window.turnstile?.remove(cap);
    } catch {}
  cap = undefined;
}
export async function widget(mode, onGoogle, onError) {
  endWidget();
  const version = widgetVersion,
    challenge = document.querySelector("#captcha"),
    status = document.querySelector("#verify-state");
  const active = () => version === widgetVersion && challenge?.isConnected;
  const retry = (node, label, fn) => {
    if (!active()) return;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = fn;
    node.replaceChildren(button);
    node.hidden = false;
  };
  const progress = (node, text) => {
    node.hidden = false;
    node.innerHTML = '<i class="spinner"></i> ' + text;
  };
  async function verify() {
    if (!active()) return;
    if (cap != null)
      try {
        window.turnstile?.remove(cap);
      } catch {}
    cap = undefined;
    challenge.replaceChildren();
    progress(status, "Đang tải xác minh…");
    try {
      await script(
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
      );
      if (!active()) return;
      status.hidden = true;
      cap = turnstile.render(challenge, {
        sitekey: TURNSTILE_SITEKEY,
        action: mode,
        size: challenge.clientWidth < 300 ? "compact" : "flexible",
        theme: "light",
        callback: () => {
          if (active()) status.hidden = true;
        },
        "error-callback": () => {
          retry(status, "Tải lại xác minh", verify);
          return true;
        },
        "expired-callback": () => {
          if (active() && cap != null) turnstile.reset(cap);
        },
      });
    } catch {
      retry(status, "Tải lại xác minh", verify);
    }
  }
  const box = document.querySelector("#identity-button"),
    slot = document.querySelector("#google-state");
  async function googleButton() {
    if (!active() || !box) return;
    resizeObserver?.disconnect();
    clearTimeout(fallbackTimer);
    box.replaceChildren();
    progress(slot, "Đang tải Google…");
    try {
      await script("https://accounts.google.com/gsi/client");
      if (!active()) return;
      googleCallback = (r) => {
        if (active() && r.credential) onGoogle(r.credential).catch(onError);
      };
      if (!identityService) {
        const service=window.google.accounts.id;
        service.initialize({
          client_id: GOOGLE_CLIENT_ID,
          auto_select: false,
          callback: (r) => googleCallback?.(r),
        });
        identityService = service;
      }
      let lastWidth = 0;
      function paint() {
        const width = Math.min(
          Math.floor(box.parentElement.clientWidth) - 4,
          400,
        );
        if (!active() || width < 170 || width === lastWidth) return;
        lastWidth = width;
        box.replaceChildren();
        identityService.renderButton(box, {
          theme: "outline",
          size: "large",
          shape: "pill",
          locale: "vi",
          text: "continue_with",
          width,
        });
        clearTimeout(fallbackTimer);
        const inspect = () => {
          if (!active()) return;
          const frame = box.querySelector("iframe");
          if (frame && frame.getBoundingClientRect().height > 10) {
            slot.hidden = true;
            return true;
          }
        };
        if (!inspect())
          fallbackTimer = setTimeout(() => {
            if (!inspect()) retry(slot, "Tải lại nút Google", googleButton);
          }, 5500);
        box
          .querySelector("iframe")
          ?.addEventListener("load", inspect, { once: true });
      }
      paint();
      resizeObserver = new ResizeObserver(paint);
      resizeObserver.observe(box.parentElement);
    } catch {
      retry(slot, "Thử lại đăng nhập Google", googleButton);
    }
  }
  await Promise.all([
    verify(),
    googleButton(),
    connect().catch((err) => {
      if (active()) onError(err);
    }),
  ]);
}
export async function authenticate(mode, b) {
  try {
    await connect();
    const token = cap != null && window.turnstile?.getResponse(cap);
    if (!token) throw Error("Vui lòng hoàn thành xác minh bảo mật.");
    if (mode === "reset") {
      await api("reset", { email: b.email, token });
      return;
    }
    if (mode === "register") {
      await api("register", {
        token,
        name: b.name,
        email: b.email,
        password: b.password,
      });
      return;
    }
    const r = b.credential
      ? await auth.signInWithCredential(
          firebase.auth.GoogleAuthProvider.credential(b.credential),
        )
      : await auth.signInWithEmailAndPassword(b.email, b.password);
    if (!r.user.emailVerified) {
      await r.user.sendEmailVerification();
      throw Error("Hãy mở thư xác minh rồi đăng nhập lại.");
    }
    let data = await api("login", { token });
    localStorage.setItem("nx-signed", "yes");
    return data.state;
  } catch (e) {
    if (window.turnstile && cap != null) turnstile.reset(cap);
    if (e.code)
      throw Error(
        {
          "auth/email-already-in-use": "Email đã được sử dụng.",
          "auth/weak-password": "Hãy chọn mật khẩu mạnh hơn.",
          "auth/too-many-requests": "Vui lòng thử lại sau.",
        }[e.code] ||
          "Không đăng nhập được. Kiểm tra thông tin hoặc cấu hình dịch vụ.",
      );
    throw e;
  }
}
export async function password(b) {
  let u = auth.currentUser;
  try {
    await u.reauthenticateWithCredential(
      firebase.auth.EmailAuthProvider.credential(u.email, b.old),
    );
    await u.updatePassword(b.password);
    localStorage.removeItem("nx-signed");
    await auth.signOut();
  } catch {
    throw Error("Không đổi được mật khẩu. Hãy kiểm tra mật khẩu hiện tại.");
  }
}
