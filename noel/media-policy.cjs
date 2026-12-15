const sharp=require("sharp");
const {Fault,check}=require("./core.cjs");
const day=86400000;
const norm=q=>q.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();
const prohibited=q=>/\b(porn(?:ography|hub)?|xxx|nsfw|hentai|nudes?|naked|explicit sex|sex video|phim sex|khoa than|khieu dam|doi truy|anh nong|18 plus|hiep dam|dam o|mau me|chat (?:dau|tay|chan|xac)|cat co nguoi|phan xac|dismember(?:ed|ment)?|gore|beheading|decapitation)\b/.test(norm(q))||/\b18\s*\+/.test(q);
function warning(message){
  const e=new Fault(message,403);e.mediaWarning=true;throw e;
}
function active(user,now=Date.now()){
  const p=user?.mediaPolicy;
  if(p?.strikes>=4)warning("Tài khoản đã bị khóa vĩnh viễn vì vi phạm quy định hình ảnh. Liên hệ hỗ trợ nếu có nhầm lẫn.");
  if(p?.until>now)warning("Tài khoản bị khóa đến "+new Date(p.until).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})+" (giờ Việt Nam).");
}
async function violation(store,uid,reason,now=Date.now()){
  const state=await store.run(s=>{
    const u=s.users.find(v=>v.uid===uid);
    check(u,"Không tìm thấy tài khoản.",403);
    active(u,now);
    const old=u.mediaPolicy;
    if(old&&now-old.at<2000)return old;
    const strikes=(old?.strikes||0)+1;
    const until=strikes===2?now+day:strikes===3?now+7*day:0;
    u.mediaPolicy={strikes,until,at:now};
    s.audit.unshift({uid,at:now,op:"mediaViolation",id:String(strikes),result:reason});
    return u.mediaPolicy;
  });
  active({mediaPolicy:state},now);
  warning("Nội dung bị chặn. Không tìm hoặc đăng ảnh khiêu dâm, máu me hay bạo lực nặng. Tái phạm sẽ bị khóa 1 ngày, 7 ngày, sau đó vĩnh viễn.");
}
async function remote(url,opts,message){
  try{
    const r=await fetch(url,{...opts,redirect:"error",signal:AbortSignal.timeout(12000)});
    if(r.ok)return await r.json();
  }catch{}
  throw new Fault(message,503);
}
async function inspect(images){
  const key=process.env.GOOGLE_VISION_API_KEY?.trim();
  const unavailable="Chưa kiểm tra được hình ảnh. Vui lòng thử lại sau.";
  check(key,unavailable,503);
  const levels=["VERY_UNLIKELY","UNLIKELY","POSSIBLE","LIKELY","VERY_LIKELY"];
  const scores=[];
  for(let i=0;i<images.length;i+=12){
    const requests=images.slice(i,i+12).map(image=>({image:{content:image.toString("base64")},features:[{type:"SAFE_SEARCH_DETECTION"}]}));
    const data=await remote("https://vision.googleapis.com/v1/images:annotate",{
      method:"POST",headers:{"content-type":"application/json","x-goog-api-key":key},body:JSON.stringify({requests})
    },unavailable);
    check(data.responses?.length===requests.length,unavailable,503);
    for(const r of data.responses){
      const values=["adult","violence","racy"].map(k=>levels.indexOf(r.safeSearchAnnotation?.[k]));
      check(values.every(n=>n>=0),unavailable,503);
      scores.push(Math.max(...values));
    }
  }
  return scores;
}
// Decode the actual public rendition, including disposal/composition of GIF frames.
async function sheets(bytes){
  const source=sharp(bytes,{animated:true,limitInputPixels:32000000,failOn:"error"});
  const meta=await source.metadata(),n=meta.pages||1;
  check(n<=100,"Chọn ảnh động tối đa 100 khung hình.");
  if(n===1)return [await source.flatten({background:"#fff"}).resize(768,768,{fit:"inside",withoutEnlargement:true}).jpeg().toBuffer()];
  const {data,info}=await source.flatten({background:"#fff"}).resize(320,320,{fit:"inside"}).removeAlpha().toColourspace("srgb").raw().toBuffer({resolveWithObject:true});
  const w=info.width,h=info.height/n;
  check(Number.isInteger(h)&&info.channels===3,"Không đọc được ảnh động.");
  const out=[];
  for(let i=0;i<n;i+=9){
    const frames=[];
    for(let j=0;j<9&&i+j<n;j++){
      const offset=(i+j)*w*h*3;
      frames.push({input:data.subarray(offset,offset+w*h*3),raw:{width:w,height:h,channels:3},left:j%3*w,top:Math.floor(j/3)*h});
    }
    out.push(await sharp({create:{width:Math.min(3,frames.length)*w,height:Math.ceil(frames.length/3)*h,channels:3,background:"white"}}).composite(frames).jpeg().toBuffer());
  }
  return out;
}
async function moderate(bytes,store,uid,external=false){
  const scores=await inspect(await sheets(bytes));
  const severity=Math.max(...scores);
  if(!external&&severity===4)await violation(store,uid,"upload");
  if(severity>=2)warning("Ảnh có thể chứa nội dung nhạy cảm. Hãy chọn ảnh khác. Lần này không tính vi phạm.");
}
module.exports={active,violation,prohibited,inspect,moderate,remote,sheets};
