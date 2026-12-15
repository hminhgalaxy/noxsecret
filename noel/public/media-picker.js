import {sheet} from "./controls.js";
export function bindMedia(dialog,api,icon){
  window.addEventListener("nx-media-warning",event=>{
    const {panel,show,close}=sheet("Cảnh báo nội dung");
    panel.classList.add("media-alert");
    const text=document.createElement("p"),button=document.createElement("button");
    text.textContent=event.detail;
    button.className="primary";button.textContent="Đã hiểu";button.onclick=close;
    panel.append(text,button);show();
  });
  function enhance(){
    for(const file of dialog.querySelectorAll('input[type=file][accept*="image/"]:not([data-search-ready])')){
      file.dataset.searchReady="1";
      const bar=document.createElement("div");
      bar.className="find-media";
      bar.innerHTML='<button type="button">'+icon("search")+' Tìm ảnh</button><button type="button">'+icon("image")+' Tìm GIF</button><small>Ảnh mới được kiểm tra qua Google Vision. Không đăng ảnh riêng tư hoặc nội dung nhạy cảm.</small>';
      if(file.closest('[data-photo="banner"]')||file.form?.elements.namedItem("slot")?.value==="banner"){
        const video=document.createElement("input"),pick=document.createElement("button"),note=document.createElement("small");
        video.type="file";video.accept="video/mp4,video/webm,video/quicktime";video.hidden=true;
        pick.type="button";pick.textContent="Chọn video bìa";
        note.textContent="Tối đa 40 MB · Lặp 5 giây đầu, không tiếng. Chọn Giữ gốc để giữ chuyển động.";
        pick.onclick=()=>video.click();
        video.onchange=async()=>{
          const source=video.files[0];if(!source)return;
          video.value="";pick.disabled=true;pick.setAttribute("aria-busy","true");
          note.textContent="Đang tạo ảnh bìa động…";
          try{
            const blob=await (await import("./video-cover.js")).asCover(source,()=>file.isConnected);
            if(!file.isConnected)return;
            const dt=new DataTransfer();dt.items.add(new File([blob],"cover.webp",{type:"image/webp"}));
            file.files=dt.files;file.dispatchEvent(new Event("change",{bubbles:true}));
            note.textContent="Chọn Giữ gốc khi căn ảnh để giữ chuyển động.";
          }catch(e){note.textContent=e.message}
          finally{pick.disabled=false;pick.removeAttribute("aria-busy")}
        };
        bar.append(pick,note);file.after(video);
      }
      const target=file.closest("label,.frame-tools")||file;
      target.after(bar);
      bar.querySelectorAll("button").forEach((button,i)=>button.onclick=()=>openPicker(file,!!i,api,icon));
    }
  }
  new MutationObserver(enhance).observe(dialog,{childList:true,subtree:true});
}
function openPicker(file,gif,api,icon){
  const {panel,show,close}=sheet("Tìm trên Google Images");
  panel.classList.add("media-browser");
  panel.insertAdjacentHTML("beforeend",`
    <div class="media-tabs"><button type="button">Ảnh</button><button type="button">GIF</button></div>
    <form><input type="search" minlength="2" maxlength="90" aria-label="Từ khóa" placeholder="Ví dụ: mèo tuyết" required autocomplete="off">
      <button class="primary" aria-label="Tìm kiếm">${icon("search")}</button></form>
    <small>Chỉ chọn ảnh bạn có quyền sử dụng. Từ khóa được gửi qua SerpApi. Nội dung khiêu dâm hoặc bạo lực nặng có thể khiến tài khoản bị khóa.</small>
    <p role="status"></p><div class="media-results"></div>`);
  const find=q=>panel.querySelector(q),form=find("form"),input=find("input"),status=find("p"),grid=find(".media-results"),tabs=panel.querySelectorAll(".media-tabs button");
  let busy=false;
  function refresh(){
    tabs.forEach((t,i)=>t.setAttribute("aria-pressed",String(!!i===gif)));
    grid.replaceChildren();status.textContent="";
  }
  async function run(job){
    if(busy)return;
    busy=true;
    panel.setAttribute("aria-busy","true");
    status.innerHTML='<i class="spinner"></i> Đang kiểm tra ảnh…';
    try{await job()}catch(e){status.textContent=e.message}
    finally{busy=false;panel.removeAttribute("aria-busy")}
  }
  tabs.forEach((button,i)=>button.onclick=()=>{
    if(busy||gif===!!i)return;
    gif=!!i;refresh();if(input.value.trim().length>=2)form.requestSubmit();
  });
  form.onsubmit=e=>{
    e.preventDefault();e.stopPropagation();
    if(busy)return;
    refresh();
    run(async()=>{
      const {items}=await api("image-search",{q:input.value,gif});
      if(!panel.isConnected)return;
      status.textContent=items.length?(gif?"Chọn ảnh để tải bản động.":"Chọn ảnh để căn chỉnh."):"Không có kết quả phù hợp. Thử từ khóa khác.";
      for(const {image,source,...ref} of items){
        const tile=document.createElement("button"),img=new Image(),label=document.createElement("span");
        tile.type="button";img.alt="";img.src="data:image/jpeg;base64,"+image;
        label.textContent=source;tile.append(img,label);grid.append(tile);
        tile.onclick=()=>run(async()=>{
          const data=await api("image-select",ref);
          if(!file.isConnected||!panel.isConnected)return;
          const bytes=Uint8Array.from(atob(data.image),c=>c.charCodeAt(0));
          const transfer=new DataTransfer();
          transfer.items.add(new File([bytes],"noxeras.webp",{type:"image/webp"}));
          file.files=transfer.files;close();
          file.dispatchEvent(new Event("change",{bubbles:true}));
        });
      }
    });
  };
  refresh();show();input.focus();
}
