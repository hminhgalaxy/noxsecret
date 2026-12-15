import {adjust} from "./adjust.js";
const musicTitle="Music • Noxeras";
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
  if(!current&&tracks.length&&enabled)start(tracks[0].id);
  sync();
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
    `<div class="studio stack"><small>Ảnh hoặc GIF tối đa 4 MB. Thay ảnh bìa sẽ ẩn cảnh cây thông.</small>${photos}<form class="stack" data-op="studio"><label>Nhạc công khai · tối đa 12 bài MP3, 4 MB mỗi bài<input type=file multiple accept="audio/mpeg,.mp3" required></label><button class="primary">Thêm nhạc</button></form>${(x.music || []).map((t,i) => `<form class="line" data-op="studio"><input type="hidden" name="removeSong" value="${k.e(t.id)}"><span>${musicTitle} ${x.music.length>1?"· "+(i+1):""}</span><button>Gỡ khỏi danh sách</button></form>`).join("")}</div>`,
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
    const candidate=await adjust(files[0],b.slot==="banner"?"banner":"original");
    if(!candidate||!f.isConnected)return;
    b.file = (await k.api.api("upload",candidate)).url;
    if (!f.isConnected) return;
  }
  await k.change("studio", b);
  k.toast("Đã cập nhật.");
}
let enabled=localStorage.getItem("nx:music")!=="off",blocked=true;
audio.preload="metadata";
try{audio.volume=.38}catch{}
audio.hidden=true;
document.body.append(audio);
function sync(){
  const btn=document.querySelector("#song-toggle"),counter=document.querySelector("#music output");
  if(btn)btn.textContent=audio.paused?"Phát nhạc":"Tạm dừng";
  if(counter)counter.textContent=(Math.max(0,tracks.findIndex(t=>t.id===current))+1)+" / "+tracks.length;
  document.querySelector("#music")?.classList.toggle("is-playing",!audio.paused);
  document.querySelector(".speaker")?.classList.toggle("playing",!audio.paused);
}
async function start(id,k){
  if(!id)return;
  if(id!==current){
    current=id;audio.src="/media/"+id+".mp3";
    if("mediaSession" in navigator&&window.MediaMetadata)
      navigator.mediaSession.metadata=new MediaMetadata({title:musicTitle});
  }
  try{await audio.play();blocked=false}
  catch(err){blocked=err.name==="NotAllowedError";if(k&&err.name!=="AbortError")k.toast("Chưa phát được nhạc. Hãy chọn bài khác.")}
  sync();
}
function resume(){if(enabled&&blocked&&audio.paused&&tracks.length)start(current||tracks[0].id)}
for(const event of ["click","keydown","touchend"])document.addEventListener(event,resume,{capture:true,passive:true});
audio.onplaying=audio.onpause=sync;
audio.onerror=()=>{blocked=false;sync()};
audio.onended=()=>{if(enabled&&tracks.length)start(tracks[(tracks.findIndex(t=>t.id===current)+1)%tracks.length].id)};
function toggle(value,k){
  enabled=value;localStorage.setItem("nx:music",value?"on":"off");
  if(value)start(current||tracks[0]?.id,k);else audio.pause();
  sync();
}
if("mediaSession" in navigator){
  navigator.mediaSession.setActionHandler("play",()=>toggle(true));
  navigator.mediaSession.setActionHandler("pause",()=>toggle(false));
}
export function player(k){
  if(!tracks.length)return;
  const pager=tracks.length>1?'<div class="track-nav"><button type="button" aria-label="Bài trước">'+k.icon("chevron-left")+'</button><output aria-live="polite"></output><button type="button" aria-label="Bài tiếp theo">'+k.icon("chevron-right")+'</button></div>':"";
  k.modal(musicTitle,'<div id="music" class="stack"><div class="sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>'+pager+'<label>Âm lượng<input type="range" min="0" max="1" step=".01" value="'+audio.volume+'"></label><button type="button" id="song-toggle" class="primary"></button></div>');
  const host=k.$("#music");
  host.querySelectorAll(".track-nav button").forEach((button,i)=>button.onclick=()=>{
    if(!tracks.length)return;
    const index=Math.max(0,tracks.findIndex(t=>t.id===current));
    enabled=true;localStorage.setItem("nx:music","on");
    start(tracks[(index+(i?1:-1)+tracks.length)%tracks.length].id,k);
  });
  host.querySelector("input").oninput=e=>audio.volume=+e.target.value;
  host.querySelector("#song-toggle").onclick=()=>toggle(audio.paused,k);
  sync();
}
