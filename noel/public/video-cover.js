// Mux canvas WebP stills as independent, full-canvas ANMF frames.
const bytes=(n,size=3)=>Uint8Array.from({length:size},(_,i)=>n>>>(8*i)&255);
function chunk(type,...parts){
  const body=new Blob(parts);
  return new Blob([type,bytes(body.size,4),body,new Uint8Array(body.size%2)]);
}
export function animation(stills,width,height,delay){
  const header=chunk("VP8X",bytes(2,4),bytes(width-1),bytes(height-1));
  const loop=chunk("ANIM",new Uint8Array(6));
  const frames=stills.map(raw=>{
    const view=new DataView(raw),read=new TextDecoder();
    for(let offset=12;offset+8<=raw.byteLength;){
      const size=view.getUint32(offset+4,true);
      const end=offset+8+size+size%2;
      const tag=read.decode(raw.slice(offset,offset+4));
      if((tag==="VP8 "||tag==="VP8L")&&end<=raw.byteLength)
        return chunk("ANMF",new Uint8Array(6),bytes(width-1),bytes(height-1),bytes(delay),bytes(2,1),raw.slice(offset,end));
      offset=end;
    }
    throw Error("Thiết bị chưa hỗ trợ tạo ảnh bìa động.");
  });
  return new Blob([chunk("RIFF","WEBP",header,loop,...frames)],{type:"image/webp"});
}
function ready(video,event,run){
  return new Promise((resolve,reject)=>{
    function done(ok){
      clearTimeout(timer);video.removeEventListener(event,pass);video.removeEventListener("error",fail);
      if(ok)resolve();else reject(Error("Không đọc được video. Thử MP4 ngắn hơn."));
    }
    const pass=()=>done(true),fail=()=>done(false),timer=setTimeout(fail,8000);
    video.addEventListener(event,pass);video.addEventListener("error",fail);
    run();
  });
}
export async function asCover(file,alive){
  if(!file.size||file.size>40000000)throw Error("Video tối đa 40 MB.");
  const video=document.createElement("video"),url=URL.createObjectURL(file);
  video.muted=true;video.playsInline=true;video.preload="auto";
  try{
    await ready(video,"loadeddata",()=>video.src=url);
    const length=Math.min(5,video.duration);
    if(!Number.isFinite(length)||length<.25||!video.videoWidth)throw Error("Video không phù hợp.");
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:false});
    for(const [width,quality] of [[640,.73],[448,.56]]){
      const scale=Math.min(1,width/video.videoWidth,400/video.videoHeight);
      canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
      canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
      const n=Math.ceil(length*10),frames=[];
      for(let i=0;i<n;i++){
        if(!alive())throw Error("Đã đóng trình chỉnh sửa.");
        const at=i*length/n;
        if(Math.abs(video.currentTime-at)>.001)await ready(video,"seeked",()=>video.currentTime=at);
        ctx.drawImage(video,0,0,canvas.width,canvas.height);
        const still=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",quality));
        if(still?.type!=="image/webp")throw Error("Hãy dùng trình duyệt hỗ trợ WebP.");
        frames.push(await still.arrayBuffer());
      }
      const output=animation(frames,canvas.width,canvas.height,Math.round(1000*length/n));
      if(output.size<=1500000)return output;
    }
    throw Error("Đoạn video quá lớn. Hãy cắt ngắn rồi thử lại.");
  }finally{
    video.removeAttribute("src");video.load();URL.revokeObjectURL(url);
  }
}
