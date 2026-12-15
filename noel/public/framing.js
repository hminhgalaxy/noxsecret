const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const fresh = () => ({ x: 50, y: 50, z: 1 });
export function framing(img, crop) {
  if (!img) return;
  const { x, y, z } = crop || fresh();
  img.style.objectPosition = img.style.transformOrigin = x + "% " + y + "%";
  img.style.transform = "scale(" + z + ")";
}
async function prepare(file) {
  if (
    !["image/gif", "image/jpeg", "image/webp", "image/png"].includes(
      file.type,
    ) ||
    file.size > 8000000
  )
    throw Error("Chọn ảnh JPG, PNG, GIF hoặc WebP dưới 8 MB.");
  if (file.type === "image/gif" || file.type === "image/webp") {
    if (file.size > 1500000) throw Error("GIF và WebP tối đa 1,5 MB.");
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(Error("Không đọc được ảnh."));
      reader.readAsDataURL(file);
    });
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height)),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(scale * bitmap.width));
    canvas.height = Math.max(1, Math.round(scale * bitmap.height));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const q of [0.91, 0.81, 0.68, 0.54]) {
      const src = canvas.toDataURL("image/jpeg", q);
      if (src.length < 2000000) return src;
    }
    throw Error("Hãy chọn ảnh có dung lượng nhỏ hơn.");
  } finally {
    bitmap.close();
  }
}
const editors = new WeakMap();
export function profileChanges(form) {
  const { items, busy } = editors.get(form);
  if (busy) throw Error("Đợi ảnh tải xong.");
  const data = {};
  for (const [kind, item] of Object.entries(items)) {
    if (!item.changed) continue;
    data[kind + "Crop"] = item.crop;
    if (item.remove)
      data[kind === "cover" ? "removeCover" : "removePortrait"] = true;
    else if (item.file)
      data[kind === "cover" ? "cover" : "photo"] = item.file.split(",")[1];
  }
  return data;
}
export function editor(
  { u, api, modal, form, input, toast, icon },
  start = "avatar",
) {
  modal(
    start==="cover"?"Đổi ảnh bìa":"Đổi ảnh đại diện",
    form(
      "profile",
      `
    <div class="frame-space"><div class="frame-view" tabindex="0" aria-label="Kéo để căn ảnh hoặc dùng các phím mũi tên"><img draggable="false" alt="Xem trước"></div></div>
    <div class="frame-tools"><button type="button" class="pick">${icon("camera")} ${start==="cover"?"Chọn ảnh hoặc video":"Chọn ảnh từ máy"}</button><input hidden type="file" accept="image/jpeg,image/webp,image/png,image/gif${start==="cover"?",video/mp4,video/webm,video/quicktime":""}"><button type="button" class="erase">Gỡ ảnh</button></div>
    <div class="frame-tuning"><div class="line"><small>Kéo để căn · Chụm để thu phóng</small><button type="button" class="reset-frame">Tự căn giữa</button></div>
    <div class="frame-tools"><input type="range" aria-label="Thu phóng" min="1" max="4" step=".01"><output></output></div></div>
    <small>JPG, PNG tối đa 8 MB · GIF, WebP tối đa 1,5 MB${start==="cover"?" · Video tối đa 40 MB, lấy 5 giây đầu, lặp không tiếng.":""}</small>`,
      "Xác nhận và lưu ảnh",
    ),
  );
  const root = document.querySelector('form[data-op="profile"]'),
    find = (q) => root.querySelector(q);
  const panel = find(".frame-view"),
    img = find("img"),
    file = find("[type=file]"),
    zoom = find("[type=range]"),
    erase = find(".erase");
  const items = {
    avatar: {
      src: u.portraitId
        ? document.querySelector("[data-portrait] img")?.src
        : "",
      id: u.portraitId,
      crop: { ...(u.avatarCrop || fresh()) },
    },
    cover: {
      src: document.querySelector("[data-cover] img.user-cover")?.src,
      id: u.coverId,
      crop: { ...(u.coverCrop || fresh()) },
    },
  };
  delete items[start==="cover"?"avatar":"cover"];
  const state = { items, busy: false };
  editors.set(root, state);
  const mode=start;
  let
    drag;
  function move() {
    const { crop, src } = items[mode];
    framing(img, src ? crop : fresh());
    zoom.value = crop.z;
    find("output").textContent = Math.round(crop.z * 100) + "%";
  }
  function render() {
    const it = items[mode];
    panel.classList.toggle("landscape", mode === "cover");
    panel.classList.toggle("fallback", !it.src);
    img.src = it.src || "/assets/noel/img/n.svg";
    erase.disabled = !it.src && !it.id;
    find(".frame-tuning").hidden = !it.src;

    move();
  }

  find(".pick").onclick = () => file.click();
  erase.onclick = () => {
    items[mode] = { changed: true, remove: true, crop: fresh() };
    render();
  };
  find(".reset-frame").onclick = () => {
    Object.assign(items[mode], { crop: fresh(), changed: true });
    move();
  };
  file.onchange = async () => {
    const photo = file.files[0],
      which = mode;
    if (!photo) return;
    file.value = "";
    const save = find("button.primary"),
      pick = find(".pick");
    state.busy = save.disabled = pick.disabled = true;
    pick.setAttribute("aria-busy", "true");
    try {
      const media=which==="cover"&&photo.type.startsWith("video/")?await (await import("./video-cover.js")).asCover(photo,()=>root.isConnected):photo;
      const src = await prepare(media);
      const test = new Image();
      test.src = src;
      await test.decode();
      if (!root.isConnected) return;
      items[which] = { src, file: src, crop: fresh(), changed: true };
      document.querySelector('form[data-op="profile"]').closest("dialog").querySelector("h2").textContent=which==="avatar"?"Căn ảnh đại diện":"Căn ảnh bìa";

      render();
    } catch (ex) {
      if (root.isConnected)
        toast(ex.name === "Error" ? ex.message : "Không mở được ảnh này.");
    } finally {
      state.busy = save.disabled = pick.disabled = false;
      pick.removeAttribute("aria-busy");
    }
  };
  zoom.oninput = () => {
    items[mode].crop.z = Number(zoom.value);
    items[mode].changed = true;
    move();
  };
  const fingers=new Map();
  const span=()=>{const [a,b]=fingers.values();return b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0};
  panel.onpointerdown = (ev) => {
    if(!items[mode].src||!img.naturalWidth)return;
    fingers.set(ev.pointerId,ev);panel.setPointerCapture(ev.pointerId);
    if(!ev.isPrimary){drag=null;return;}
    const w = panel.clientWidth,
      h = panel.clientHeight,
      scale =
        Math.max(w / img.naturalWidth, h / img.naturalHeight) *
        items[mode].crop.z;
    drag = {
      id: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      dx: img.naturalWidth * scale - w,
      dy: img.naturalHeight * scale - h,
      ...{ from: { ...items[mode].crop } },
    };
    panel.setPointerCapture(ev.pointerId);
  };
  panel.onpointermove = (ev) => {
    if(fingers.has(ev.pointerId)){
      const before=span();fingers.set(ev.pointerId,ev);
      if(before){zoom.value=clamp(items[mode].crop.z*span()/before,1,4);zoom.oninput();return}
    }
    if (!drag || ev.pointerId !== drag.id) return;
    const c = items[mode].crop;
    if (drag.dx > 1)
      c.x = clamp(
        drag.from.x - (100 * (ev.clientX - drag.x)) / drag.dx,
        0,
        100,
      );
    if (drag.dy > 1)
      c.y = clamp(
        drag.from.y - (100 * (ev.clientY - drag.y)) / drag.dy,
        0,
        100,
      );
    items[mode].changed = true;
    move();
  };
  panel.onlostpointercapture = ev => {
    fingers.delete(ev.pointerId);
    drag = null;
  };
  panel.onkeydown = (ev) => {
    if (!items[mode].src || !ev.key.startsWith("Arrow")) return;
    ev.preventDefault();
    const c = items[mode].crop;
    const key = ["ArrowLeft", "ArrowRight"].includes(ev.key) ? "x" : "y";
    c[key] = clamp(
      c[key] + (["ArrowLeft", "ArrowUp"].includes(ev.key) ? 3 : -3),
      0,
      100,
    );
    items[mode].changed = true;
    move();
  };
  render();
  for (const [key, it] of Object.entries(items))
    if (it.id && !it.src) {
      api("portrait", { cover: key === "cover" })
        .then((r) => {
          if (root.isConnected && r.id === it.id && items[key] === it) {
            it.src = "data:image/webp;base64," + r.image;
            if (mode === key) render();
          }
        })
        .catch(() => {
          if (root.isConnected && items[key] === it)
            toast("Không tải được ảnh cũ. Bạn vẫn có thể chọn ảnh khác.");
        });
    }
}

