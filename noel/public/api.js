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
  auth.languageCode="vi";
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
    .replace(/Failed to fetch|NetworkError when attempting to fetch resource/gi, "Không kết nối được với máy chủ. Kiểm tra mạng rồi thử lại.")
    .replace(/\s*\[(?:PAYOS|NX)_[A-Z_0-9]+\]/g, "")
    .replace(/payOS|Firebase|Vercel/gi, "hệ thống")
    .replace(/VietQR/gi,"QR").replace(/đối soát/gi,"xác nhận").replace(/cấu hình/gi,"cài đặt").replace(/máy chủ/gi,"hệ thống")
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
// Read the bytes before starting the request. Android file providers can
// revoke the original file handle after the chooser closes.
async function imageBytes(file) {
  if (!file?.size || file.size > 4000000 || !/^image\/(jpeg|png|gif|webp)$/.test(file.type))
    throw Error("Chọn JPG, PNG, WebP hoặc GIF tối đa 4 MB.");
  let bytes;
  try { bytes = await file.arrayBuffer(); }
  catch { throw Error("Không đọc được ảnh. Chọn lại ảnh từ máy."); }
  if (bytes.byteLength !== file.size) throw Error("Ảnh chưa tải đủ. Hãy chọn lại.");
  if (file.size > 700000 && file.type === "image/jpeg" && typeof createImageBitmap === "function") {
    let bitmap;
    try {
      bitmap = await createImageBitmap(new Blob([bytes], {type:file.type}));
      const scale = Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1,Math.round(bitmap.width*scale));
      canvas.height = Math.max(1,Math.round(bitmap.height*scale));
      canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);
      const reduced = await new Promise(resolve => canvas.toBlob(resolve,"image/jpeg",0.9));
      if (reduced?.type === file.type && reduced.size && reduced.size < bytes.byteLength)
        bytes = await reduced.arrayBuffer();
    } catch { /* Keep the original bytes if this browser cannot resize. */ }
    finally { bitmap?.close(); }
  }
  return bytes;
}
function asBase64(bytes) {
  const view = new Uint8Array(bytes);
  let raw = "";
  for (let i=0;i<view.length;i+=16384)
    raw += String.fromCharCode(...view.subarray(i,i+16384));
  return btoa(raw);
}
async function request(op, b = {}) {
  const image = op === "upload", song = op === "song";
  const h = {"Content-Type":"application/json"};
  let payload, bytes;
  if (image) {
    bytes = await imageBytes(b);
    if (bytes.byteLength <= 3000000) payload = JSON.stringify({mime:b.type,image:asBase64(bytes)});
  }
  if (song || (image && !payload)) {
    h["Content-Type"]="application/octet-stream";
    h["X-File-Type"]=b.type;
    payload = bytes || await b.arrayBuffer();
  } else if (!image) payload = JSON.stringify(b);
  if (auth?.currentUser && !["catalog", "register", "reset"].includes(op)) {
    h.Authorization = "Bearer " + (await auth.currentUser.getIdToken());
  }
  const url = "/api/noel?op=" + encodeURIComponent(op);
  let r, data;
  for (let attempt=0; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),image ? 45000 : 60000);
    try {
      r = await fetch(url,{method:"POST",headers:h,body:payload,cache:"no-store",signal:controller.signal});
      data = await r.json();
      if (!data || typeof data !== "object") throw Error();
      break;
    } catch {
      if (r?.status === 413) throw Error("Tệp quá lớn. Hãy chọn ảnh hoặc tệp nhỏ hơn.");
      if (image && !attempt && navigator.onLine !== false && (!r || r.status>=500)) {
        r = null;
        // Alternate transport, same bytes. Never replay financial actions.
        h["Content-Type"]="application/octet-stream";
        h["X-File-Type"]=b.type;
        payload = bytes;
        await new Promise(resolve=>setTimeout(resolve,650));
        continue;
      }
      const message = image ? "Chưa tải được ảnh. Kiểm tra mạng rồi bấm lưu lại."
        : op==="category" ? "Chưa xác nhận được danh mục. Kiểm tra mạng rồi bấm lưu lại."
        : ["buy","deposit"].includes(op) ? "Mất kết nối. Kiểm tra lịch sử trước khi thử lại."
        : "Không nhận được phản hồi. Kiểm tra kết nối mạng.";
      throw Object.assign(Error(message),{uncertain:true});
    } finally { clearTimeout(timer); }
  }
  if (r.ok && image && !/^\/media\/[a-f0-9-]{36}\.webp$/.test(data.url))
    throw Error("Chưa nhận được ảnh đã lưu. Hãy thử lại.");
  if (!r.ok) {
    if(data.code==="NX_MEDIA_POLICY")window.dispatchEvent(new CustomEvent("nx-media-warning",{detail:data.error}));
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

export async function resetAction(code,password){
  try {
    await connect();
    if(!password)return await auth.verifyPasswordResetCode(code);
    await auth.confirmPasswordReset(code,password);
    localStorage.removeItem("nx-signed");
    await auth.signOut().catch(()=>{});
  } catch(e) {
    const invalid=["auth/expired-action-code","auth/invalid-action-code","auth/user-disabled","auth/user-not-found"].includes(e.code);
    throw Object.assign(Error(e.code==="auth/weak-password"?"Hãy dùng mật khẩu mạnh hơn.":"Chưa đổi được mật khẩu. Hãy thử lại."),{invalid});
  }
}
