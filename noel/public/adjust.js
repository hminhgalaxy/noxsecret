import {sheet} from "./controls.js";
export async function adjust(file,mode="square"){
  if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>8388608)
    throw Error("Chọn ảnh JPG, PNG, WebP hoặc GIF dưới 8 MB.");
  const img=new Image(),url=URL.createObjectURL(file);
  img.src=url;
  try{
    await img.decode();
    const W=img.naturalWidth,H=img.naturalHeight;
    if(!W||!H||W*H>40000000)throw Error("Ảnh quá lớn.");
    const ratio=mode==="original"?W/H:mode==="banner"?3.2:1;
    const animated=file.type==="image/gif"||(file.type==="image/webp"&&new TextDecoder().decode(await file.slice(0,64).arrayBuffer()).includes("ANIM"));
    return await new Promise((resolve,reject)=>{
      const {panel,close,show}=sheet("Điều chỉnh ảnh",()=>resolve(null));
      panel.classList.add("photo-lab");
      panel.insertAdjacentHTML("beforeend",`
        <div class="lab-wrap"><canvas aria-label="Kéo để di chuyển ảnh"></canvas></div>
        <div class="line"><small>Kéo để căn · Chụm để thu phóng</small><output></output></div>
        <input type="range" aria-label="Độ phóng" min="1" max="4" step=".01" value="1">
        <div class="lab-tools"><button type="button">Vừa khung</button><button type="button">Lấp đầy</button><button type="button">Xoay 90°</button></div>
        ${animated?'<small>Để giữ ảnh động, chọn Giữ gốc. Cắt ảnh sẽ tạo ảnh tĩnh.</small>':""}
        <div class="sheet-buttons"><button type="button">Hủy</button>${animated?'<button type="button" class="keep">Giữ gốc</button>':""}<button type="button" class="primary">Dùng ảnh</button></div>`);
      const $=q=>panel.querySelector(q),canvas=$("canvas"),g=canvas.getContext("2d"),slider=$("input");
      const [fit,fill,rotate]=panel.querySelectorAll(".lab-tools button");
      const size=Math.min(1600,Math.max(720,W,H));
      const w=canvas.width=Math.max(1,Math.round(size*Math.min(1,ratio)));
      const h=canvas.height=Math.max(1,Math.round(size/Math.max(1,ratio)));
      let x=0,y=0,z=1,angle=0,cover=mode==="banner";
      const clamp=(v,r)=>Math.max(-r,Math.min(v,r));
      function draw(){
        const a=angle%2?H:W,b=angle%2?W:H;
        const scale=(cover?Math.max:Math.min)(w/a,h/b)*z;
        x=clamp(x,Math.abs(a*scale-w)/2);y=clamp(y,Math.abs(b*scale-h)/2);
        g.clearRect(0,0,w,h);g.save();g.translate(w/2+x,h/2+y);
        g.rotate(angle*Math.PI/2);g.scale(scale,scale);g.drawImage(img,-W/2,-H/2);g.restore();
        slider.value=z;$("output").textContent=Math.round(z*100)+"%";
        fit.setAttribute("aria-pressed",!cover);fill.setAttribute("aria-pressed",cover);
      }
      function reset(full){cover=full;x=y=0;z=1;draw()}
      fit.onclick=()=>reset(false);fill.onclick=()=>reset(true);
      rotate.onclick=()=>{angle++;reset(cover)};
      slider.oninput=()=>{z=+slider.value;draw()};
      const points=new Map();
      const gap=()=>{const [a,b]=points.values();return b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0};
      canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e)};
      canvas.onlostpointercapture=e=>points.delete(e.pointerId);
      canvas.onpointermove=e=>{
        const old=points.get(e.pointerId);if(!old)return;
        const d=gap();points.set(e.pointerId,e);
        if(d)z=Math.max(1,Math.min(4,z*gap()/d));
        else{x+=(e.clientX-old.clientX)*w/canvas.clientWidth;y+=(e.clientY-old.clientY)*h/canvas.clientHeight}
        draw();
      };
      $(".sheet-buttons button").onclick=close;
      if(animated)$(".keep").onclick=()=>{resolve(file);close()};
      $(".primary").onclick=()=>{
        $(".primary").disabled=true;
        canvas.toBlob(blob=>{
          if(blob)resolve(new File([blob],"anh.webp",{type:blob.type}));
          else reject(Error("Không lưu được ảnh."));
          close();
        },mode==="original"?"image/jpeg":"image/webp",.91);
      };
      draw();show();
    });
  }finally{URL.revokeObjectURL(url)}
}
