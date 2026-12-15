const {get}=require("node:https");
const {lookup}=require("node:dns/promises");
const {isIP}=require("node:net");
const {createHmac}=require("node:crypto");
const sharp=require("sharp");
const {check,Fault}=require("./core.cjs");
const {prohibited,inspect,moderate,remote,violation}=require("./media-policy.cjs");
function publicIP(ip){
  const [a,b]=ip.split(".").map(Number);
  return isIP(ip)===4 && ![0,10,127].includes(a)&&a<224&&!(a===100&&b>=64&&b<=127)&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&!(a===192&&[0,88,168].includes(b))&&!(a===198&&[18,19,51].includes(b))&&!(a===203&&b===0);
}
// Only fetch HTTPS search results, pin the verified DNS answer and never follow redirects.
async function loadImage(src,max){
  const url=new URL(src);
  if(url.protocol!=="https:"||url.port||url.username||url.password||isIP(url.hostname)||url.hostname.includes(":")||!url.hostname.includes("."))throw Error();
  const {address}=await lookup(url.hostname,{family:4});
  if(!publicIP(address))throw Error();
  return new Promise((resolve,reject)=>{
    const req=get(url,{agent:false,family:4,lookup:(_,opts,cb)=>cb(null,address,4),signal:AbortSignal.timeout(5500),headers:{Accept:"image/jpeg,image/png,image/webp,image/gif"}},r=>{
      if(r.statusCode!==200||!/^image\/(gif|jpeg|png|webp)\b/i.test(r.headers["content-type"]||"")||Number(r.headers["content-length"])>max){r.destroy();reject(Error());return}
      const chunks=[];let size=0;
      r.on("error",reject).on("data",chunk=>{
        size+=chunk.length;
        if(size>max){r.destroy();reject(Error())}else chunks.push(chunk);
      }).on("end",()=>resolve(Buffer.concat(chunks)));
    });
    req.on("error",reject);
  });
}
const sign=(uid,url,until,gif)=>createHmac("sha256",process.env.INVENTORY_KEY).update(JSON.stringify(["media-v1",uid,url,until,gif])).digest("hex");
async function search(b,store,uid){
  const q=typeof b.q==="string"?b.q.trim():"",gif=b.gif===true;
  check(q.length>=2&&q.length<=90,"Nhập từ 2 đến 90 ký tự.");
  if(prohibited(q))await violation(store,uid,"query");
  const key=process.env.SERPAPI_KEY?.trim();
  check(key&&process.env.GOOGLE_VISION_API_KEY?.trim(),"Tìm ảnh đang chờ kích hoạt.",503);
  const params=new URLSearchParams({engine:"google_images",q:gif?q+" filetype:gif":q,hl:"vi",gl:"vn",safe:"active",api_key:key});
  if(gif)params.set("image_type","animated");
  const data=await remote("https://serpapi.com/search.json?"+params,{},"Tìm kiếm đang bận. Thử lại sau.");
  const choices=(data.images_results||[]).filter(r=>typeof r.original==="string"&&r.original.startsWith("https://")&&r.original.length<=1800&&!prohibited([r.title,r.source,r.original].join(" "))).slice(0,8);
  const rows=(await Promise.all(choices.map(async r=>{
    try{
      const buf=await loadImage(r.thumbnail,650000);
      const thumb=sharp(buf,{limitInputPixels:2000000});
      if(!["png","jpeg","webp","gif"].includes((await thumb.metadata()).format))return;
      const image=await thumb.resize(300,300,{fit:"inside"}).jpeg({quality:78}).toBuffer();
      const until=Date.now()+600000;
      return {image,source:new URL(r.original).hostname,url:r.original,gif,until,token:sign(uid,r.original,until,gif)};
    }catch{}
  }))).filter(Boolean);
  const scores=await inspect(rows.map(x=>x.image));
  return {items:rows.filter((_,i)=>scores[i]<2).map(row=>({...row,image:row.image.toString("base64")}))};
}
async function select({url,until,gif,token},store,uid){
  check(typeof url==="string"&&typeof gif==="boolean"&&Number.isSafeInteger(until)&&until>Date.now()&&token===sign(uid,url,until,gif),"Kết quả đã hết hạn. Tìm lại ảnh.",403);
  let bytes;
  try{
    const original=await loadImage(url,4000000);
    const img=sharp(original,{animated:true,limitInputPixels:24000000,failOn:"error"});
    const meta=await img.metadata();
    if(!["jpeg","png","webp","gif"].includes(meta.format)||(meta.pages||1)>100||(gif&&!(meta.pages>1)))throw Error();
    if(!(meta.pages>1))img.rotate();
    bytes=await img.resize(1100,1100,{fit:"inside",withoutEnlargement:true}).webp({quality:78,loop:0}).toBuffer();
    if(bytes.length>1500000)throw Error();
  }catch{throw new Fault("Ảnh quá lớn hoặc nguồn không cho tải. Hãy chọn ảnh khác.")}
  await moderate(bytes,store,uid,true);
  return {image:bytes.toString("base64")};
}
module.exports={search,select,publicIP};
