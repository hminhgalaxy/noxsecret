const audio = new Audio();
let tracks = [],
  current = "",
  shown = "";
export function decorate(k, page) {
  const x = k.s.settings;
  tracks = x.music || [];
  if (current && !tracks.some((t) => t.id === current)) {
    audio.pause();
    current = "";
  }
  document.body.style.background = x.background
    ? 'linear-gradient(#f6faff99,#f6faffaa),url("' +
      x.background +
      '") center/cover fixed'
    : "";
  const n = x.notice;
  if (
    !n ||
    shown === n.id ||
    page !== "home" ||
    k.$("dialog").open ||
    Number(localStorage.getItem("nx:pause:" + n.id)) > Date.now()
  )
    return;
  if(k.$("main").querySelector(".shop-bulletin"))return;
  const box=document.createElement("details");
  box.className="shop-bulletin";
  box.innerHTML='<summary>'+k.icon("bell")+'<span>'+k.e(n.text.slice(0,100))+'</span>'+k.icon("chevron-down")+'</summary><p data-copyable>'+k.e(n.text)+'</p><div class="row"><button type="button">Đóng</button><button type="button">Ẩn 2 giờ</button></div>';
  box.querySelectorAll("button").forEach((button,i)=>button.onclick=()=>{
    if(i)localStorage.setItem("nx:pause:"+n.id,String(Date.now()+7200000));
    shown=n.id;box.remove();
  });
  k.$("main").prepend(box);
}
export function announce(k) {
  if (!k.s.admin) return;
  k.modal(
    "Thông báo trang chủ",
    k.form(
      "studio",
      `<label>Nội dung<textarea name="text" rows="6" maxlength="1500">${k.e(k.s.settings.notice?.text)}</textarea></label><small>Để trống và lưu để ngừng hiển thị.</small>`,
      "Lưu thông báo",
    ),
  );
}
export function studio(k) {
  if (!k.s.admin) return;
  const x = k.s.settings;
  const photos = ["banner", "background"]
    .map(
      (slot, i) =>
        `<section><form class="stack" data-op="studio"><input type="hidden" name="slot" value="${slot}"><label>${i ? "Hình nền web" : "Ảnh bìa trang chủ"}<input type="file" accept="image/jpeg,image/webp,image/gif,image/png" required></label><button>Lưu ảnh</button></form>${x[slot] ? `<form data-op="studio"><input type="hidden" name="slot" value="${slot}"><button>Khôi phục mặc định</button></form>` : ""}</section>`,
    )
    .join("");
  k.modal(
    "Giao diện & nhạc",
    `<div class="studio stack"><small>Ảnh hoặc GIF tối đa 4 MB. Thay ảnh bìa sẽ ẩn cảnh cây thông.</small>${photos}<form class="stack" data-op="studio"><label>Nhạc công khai · tối đa 12 bài MP3, 4 MB mỗi bài<input type=file multiple accept="audio/mpeg,.mp3" required></label><button class="primary">Thêm nhạc</button></form>${(x.music || []).map((t) => `<form class="line" data-op="studio"><input type="hidden" name="removeSong" value="${k.e(t.id)}"><span>${k.e(t.name)}</span><button>Gỡ khỏi danh sách</button></form>`).join("")}</div>`,
  );
}
export async function studioSubmit(k, f, b) {
  if (!k.s.admin) return;
  const files = Array.from(f.querySelector("input[type=file]")?.files || []);
  if (files.some((x) => x.size > 4000000)) throw Error("Mỗi tệp tối đa 4 MB.");
  if (files.length && !b.slot) {
    if (files.length + (tracks.length || 0) > 12)
      throw Error("Tối đa 12 bài nhạc.");
    let added = 0;
    try {
      for (const file of files) {
        if (!f.isConnected) break;
        const { state } = await k.api.api("song", file);
        k.set(state);
        added++;
      }
    } finally {
      if (added) {
        if (f.isConnected) k.close();
        k.render();
        k.toast("Đã thêm " + added + " bài.");
      }
    }
    return;
  }
  if (files.length) {
    b.file = (await k.api.api("upload", files[0])).url;
    if (!f.isConnected) return;
  }
  await k.change("studio", b);
  k.toast("Đã cập nhật.");
}
export function player(k) {
  if (!tracks.length) return;
  k.modal(
    "Nhạc nền",
    '<div id="music" class="stack"><select aria-label="Chọn bài">' +
      tracks
        .map(
          (t) =>
            '<option value="' + k.e(t.id) + '">' + k.e(t.name) + "</option>",
        )
        .join("") +
      "</select></div>",
  );
  const host = k.$("#music"),
    sel = host.querySelector("select");
  audio.controls = true;
  host.append(audio);
  async function play(id) {
    if (!id) return;
    if (id !== current) {
      current = id;
      audio.src = "/media/" + id + ".mp3";
    }
    sel.value = id;
    if(sel.nextElementSibling?.classList.contains("nx-select"))sel.nextElementSibling.textContent=sel.selectedOptions[0]?.text||"Chọn bài";
    try {
      await audio.play();
    } catch (err) {
      if (err.name !== "AbortError")
        k.toast("Không phát được bài này. Hãy chọn bài khác.");
    }
  }
  sel.onchange = () => play(sel.value);
  audio.onended = () =>
    play(
      tracks[(tracks.findIndex((x) => x.id === current) + 1) % tracks.length]
        ?.id,
    );
  if (audio.paused) play(current || tracks[0].id);
  else sel.value = current;
}
