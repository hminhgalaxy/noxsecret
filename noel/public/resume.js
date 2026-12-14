import {
  adminPlace,
  adminClick,
  inventoryDraft,
  restoreInventory,
} from "./admin.js";
import { profileDraft, restoreProfile } from "./framing.js";
import { announce } from "./studio.js";
import { editPromotion } from "./perks.js";
import { current, routes, url } from "./routes.js";

// Only explicit non-secret fields. Never serialize a form, a session or a checkout.
const fields = {
  category: "id name description rank hidden",
  item: "id name cat status price level sea race fruit gear mastery beli fragments description warranty featured",
  post: "title body hidden",
  profile: "name",
  content: "title subtitle contact guide policy",
  studio: "text",
  promo: "code kind value minimum limit ipLimit days end enabled",
};
const ttl = 86400000;
let db;
function cache(key, value) {
  if (!db)
    db = new Promise((resolve, reject) => {
      const req = indexedDB.open("nx-workspace", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("media");
      req.onsuccess = () => resolve(req.result);
      req.onerror = req.onblocked = () => reject(Error());
    });
  return db.then(
    (conn) =>
      new Promise((resolve, reject) => {
        const store = conn
          .transaction("media", value === undefined ? "readonly" : "readwrite")
          .objectStore("media");
        const req =
          value === undefined
            ? store.get(key)
            : value === null
              ? store.delete(key)
              : store.put(value, key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}
export function workspace({ kit, place, apply, hub, dialog }) {
  let ready = false,
    timeout,
    key,
    lastMedia = false,
    lastForm,
    stamp;
  function clear() {
    clearTimeout(timeout);
    if (!key) return;
    try {
      localStorage.removeItem(key);
    } catch {}
    cache(key, null).catch(() => {});
    lastMedia = false;
  }
  function save() {
    clearTimeout(timeout);
    if (!ready || !kit().s.me || key !== "nx:work:" + kit().s.me.uid) return;
    const [page, selected] = current();
    if (!Object.hasOwn(routes, page) && page !== "item") return;
    if (["login", "register", "reset", "payment"].includes(page)) return;
    const snapshot = {
      at: Date.now(),
      page,
      selected,
      view: place(),
      admin: adminPlace(),
      top: scrollY,
    };
    const form =
      dialog.querySelector("form[data-op]") ||
      (page === "dev" &&
        document.querySelector('main form[data-op="content"]'));
    const op = form?.dataset.op;
    let media;
    if (
      Object.hasOwn(fields, op) &&
      (op !== "studio" || form.elements.namedItem("text"))
    ) {
      const data = {};
      for (const name of fields[op].split(" ")) {
        const el = form.elements.namedItem(name);
        if (
          !el ||
          el.readOnly ||
          ["file", "password", "hidden"].includes(el.type)
        )
          continue;
        data[name] = el.type === "checkbox" ? el.checked : el.value;
      }
      const id = form.elements.namedItem(op === "promo" ? "code" : "id");
      snapshot.edit = {
        op,
        data,
        revision: op==="promo"?form.elements.namedItem("revision")?.value:undefined,
        original: id && (id.readOnly || id.type === "hidden") ? id.value : "",
        digital: !!form.elements.namedItem("digital"),
        scroll: dialog.scrollTop,
      };
      if (["category", "content", "item", "profile"].includes(op)) {
        const inventory = inventoryDraft(form);
        snapshot.edit.images = inventory.images;
        const profile = profileDraft(form);
        if (Object.keys(inventory.files).length || profile) {
          if (lastForm !== form) {
            lastForm = form;
            stamp = crypto.randomUUID();
          }
          snapshot.media = stamp;
          media = { stamp, files: inventory.files, profile };
        }
      }
    }
    if (
      snapshot.edit?.op === "content" &&
      !media &&
      ![...form.elements].some(
        (el) =>
          el.name &&
          el.defaultValue !== undefined &&
          el.defaultValue !== el.value,
      )
    )
      delete snapshot.edit;
    try {
      localStorage.setItem(key, JSON.stringify(snapshot));
    } catch {
      return;
    }
    if (media || lastMedia) cache(key, media || null).catch(() => {});
    if(!media)lastForm=null;
    lastMedia = !!media;
  }
  function later() {
    if (ready) {
      clearTimeout(timeout);
      timeout = setTimeout(save, 180);
    }
  }
  async function start() {
    const k = kit(),
      u = k.s.me;
    if (!u || ready) return;
    key = "nx:work:" + u.uid;
    let snap;
    try {
      snap = JSON.parse(localStorage.getItem(key));
    } catch {}
    const [page] = current();
    if (
      snap &&
      (!snap.view ||
        !Number.isFinite(snap.at) ||
        Date.now() - snap.at > ttl ||
        (!Object.hasOwn(routes, snap.page) && snap.page !== "item"))
    ) {
      clear();
      snap = null;
    }
    lastMedia = !!snap?.media;
    if (
      snap &&
      !location.search &&
      !location.hash &&
      (page === "home" || page === snap.page) &&
      !["login", "register", "reset", "payment"].includes(snap.page) &&
      (snap.page !== "dev" || k.s.admin || k.s.editor) &&
      (snap.page !== "promos" || k.s.admin)
    ) {
      const before = location.href;
      const media = snap.media
        ? await Promise.race([
            cache(key).catch(() => null),
            new Promise((r) => setTimeout(() => r(null), 1200)),
          ])
        : null;
      if (location.href !== before || kit().s.me?.uid !== u.uid) return start();
      const path = snap.page === "item" ? "item/" + snap.selected : snap.page;
      k.close();
      history.replaceState({}, "", url(path));
      adminPlace(snap.admin);
      apply(snap.view);
      k.render();
      const d = snap.edit;
      if (d && Object.hasOwn(fields, d.op)) {
        const { op, original: id } = d;
        const list = {
          item: k.s.items,
          post: k.s.posts,
          category: k.s.categories,
        };
        if (op === "profile") hub.edit();
        else if (k.s.admin && op === "studio") announce(k);
        else if (k.s.admin && op === "promo") {
          if(!id || String(k.s.promos?.find(c=>c.code===id)?.revision)===d.revision)editPromotion(k,id);
          else k.toast("Mã đã thay đổi. Hãy mở lại phiên bản mới nhất.");
        }
        else if (
          (k.s.admin || k.s.editor) &&
          Object.hasOwn(list, op) &&
          (!id || list[op].some((x) => x.id === id && x.status !== "sold"))
        )
          await adminClick(
            op === "item" && d.digital ? "goods" : op,
            id,
            null,
            k,
          );
        const f = document.querySelector(
          (op === "content" ? "main" : "dialog") +
            ' form[data-op="' +
            op +
            '"]',
        );
        if (f) {
          for (const name of fields[op].split(" ")) {
            const el = f.elements.namedItem(name);
            if (!el || el.readOnly || !Object.hasOwn(d.data, name)) continue;
            if (el.type === "checkbox") el.checked = d.data[name] === true;
            else if (
              el.tagName !== "SELECT" ||
              [...el.options].some((o) => o.value === d.data[name])
            )
              el.value = d.data[name];
            if (el.tagName === "SELECT" || el.type === "date")
              el.dispatchEvent(new Event("change"));
          }
          const files = media && media.stamp === snap.media ? media : null;
          if (files) {
            lastForm = f;
            stamp = files.stamp;
          }
          restoreInventory(f, { images: d.images, files: files?.files }, k);
          restoreProfile(f, files?.profile);
          dialog.scrollTop = d.scroll;
          k.toast(
            snap.media && !files
              ? "Đã khôi phục chữ. Vui lòng chọn lại ảnh."
              : op === "item"
                ? "Đã khôi phục nháp, trừ thông tin bàn giao."
                : "Đã khôi phục bản nháp.",
          );
        }
      }
      window.scrollTo(0, snap.top || 0);
    }
    ready = true;
    for (const type of [
      "input",
      "change",
      "click",
      "draftchange",
      "pointerup",
      "popstate",
    ])
      window.addEventListener(type, later);
    window.addEventListener("scroll", later, { passive: true });
    dialog.addEventListener("scroll", later, { passive: true });
    dialog.addEventListener("close", later);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) save();
    });
    later();
  }
  return {
    start,
    save,
    clear,
    stop() {
      ready = false;
      clear();
    },
  };
}
