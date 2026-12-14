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
    el.src = src;
    el.onload = ok;
    el.onerror = () => {
      delete scripts[src];
      fail(Error("Không tải được dịch vụ đăng nhập."));
    };
    document.head.append(el);
  }));
}
async function connect() {
  if (auth) return auth;
  for (let name of ["app", "auth"])
    await script(
      "https://www.gstatic.com/firebasejs/11.10.0/firebase-" +
        name +
        "-compat.js",
    );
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
  return String(message || "Không thể thực hiện thao tác.").replace(/\s*\[(?:PAYOS|NX)_[A-Z_0-9]+\]/g,"").replace(/payOS|Firebase/gi,"hệ thống").replace(/CAPTCHA|Turnstile/gi,"xác minh bảo mật").replace(/INVENTORY_KEY|ADMIN_UID|API[_ ]KEY/gi,"cấu hình bảo mật");
}
let requests=0;
export async function api(op,b={}) {
  const visible=!["ping","chat-read","chat-list","payment-status"].includes(op);
  if(visible){requests++;document.body.classList.add("network-busy");}
  try{return await request(op,b);}finally{if(visible&&!--requests)document.body.classList.remove("network-busy");}
}
async function request(op, b = {}) {
  const upload = op === "upload",
    h = {};
  if (!upload) h["Content-Type"] = "application/json";
  if (auth?.currentUser && !["catalog", "register", "reset"].includes(op)) {
    h.Authorization = "Bearer " + (await auth.currentUser.getIdToken());
  }
  const r = await fetch("/api/noel?op=" + encodeURIComponent(op), {
    method: "POST",
    headers: h,
    body: upload ? b : JSON.stringify(b),
    cache: "no-store",
  });
  const data = await r.json().catch(() => {throw Error("Dịch vụ tạm thời không khả dụng.")});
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
  return api("catalog").catch(() => ({offline:true,settings:{},items:[],categories:[],posts:[],orders:[],deposits:[],ledger:[]}));
}
export async function widget(mode, onGoogle, onError) {
  await connect();
  await script(
    "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
  );
  if (!document.querySelector("#captcha")) return;
  cap = turnstile.render("#captcha", {
    sitekey: TURNSTILE_SITEKEY,
    action: mode,
    size: "flexible",
    theme: "light",
  });
  if (mode === "login") {
    await script("https://accounts.google.com/gsi/client");
    const box = document.querySelector("#google");
    if (!box) return;
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      auto_select: false,
      callback: (r) => onGoogle(r.credential).catch(onError),
    });
    google.accounts.id.renderButton(box, {
      theme: "outline",
      size: "large",
      width: Math.min(box.clientWidth, 400),
    });
  }
}
export async function authenticate(mode, b) {
  try {
    const token = window.turnstile?.getResponse(cap);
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

