const marks={
 zalo:`<rect width="32" height="32" rx="8" fill="#0068ff"/>
 <path fill="#fff" d="M9.5 1H24a7 7 0 0 1 7 7v12.9c-3.2 4.2-8 6.2-13 6.2-2.6 0-4.8-.4-6.9-1.2-1.9 1.1-4.3 1.8-6.7 1.6 1.5-1 2.3-2.4 2.5-3.9C4 20.9 2.6 17.4 2.6 13.5 2.6 8.6 5.2 4 9.5 1Z"/>
 <g fill="#0068ff" fill-rule="evenodd">
  <path d="M5.2 10.2h7v1.6l-4.6 6.1h4.7v1.8H5v-1.6l4.6-6.2H5.2Z"/>
  <path d="M17.5 13v-.6h1.9v7.3h-1.9v-.6c-.5.5-1.2.8-2 .8-2 0-3.4-1.7-3.4-3.9s1.4-3.8 3.4-3.8c.8 0 1.5.3 2 .8Zm-1.7 1c-1.1 0-1.8.9-1.8 2s.7 2.1 1.8 2.1 1.8-1 1.8-2.1-.7-2-1.8-2Z"/>
  <rect x="20.2" y="10" width="1.9" height="9.7" rx=".5"/>
  <path d="M26.4 12.2a3.6 3.85 0 1 0 0 7.7 3.6 3.85 0 1 0 0-7.7Zm0 1.8a1.75 2.05 0 1 0 0 4.1 1.75 2.05 0 1 0 0-4.1Z"/>
 </g>`,
 facebook:'<circle cx="16" cy="16" r="16" fill="#0866ff"/><path fill="#fff" d="M18.6 32V19h4.3l.7-5h-5v-3c0-1.5.5-2.5 2.7-2.5H24V4.2c-.9-.1-2.3-.3-4-.3-4.2 0-6.8 2.5-6.8 7V14H9v5h4.2v13Z"/>',
 tiktok:'<rect width="32" height="32" rx="8" fill="#080808"/>'+["#25f4ee","#fe2c55","white"].map((color,i)=>'<path fill="'+color+'" transform="translate('+[-1,1,0][i]+' '+[-.7,.8,0][i]+')" d="M17 5h4a6 6 0 0 0 6 6v4a10 10 0 0 1-6-2v7a7.5 7.5 0 1 1-8.5-7.4v4.2A3.4 3.4 0 1 0 17 20Z"/>').join(""),
 x:'<rect width="32" height="32" rx="8" fill="#080808"/><path fill="#fff" fill-rule="evenodd" d="M5 6h6.9l5.5 7.4L24 6h2.6l-8 9 8.5 11h-7l-5.8-7.7L7.5 26H5l8.1-9.2Zm3.7 1.8 12.4 16.4h2.4L11 7.8Z"/>'
};
const mark=key=>'<svg class="network-logo" data-network="'+key+'" aria-hidden="true" viewBox="0 0 32 32">'+marks[key]+'</svg>';
function field(k,key,label,value,attrs){
  return '<label class="social-field"><span>'+mark(key)+label+'</span><input name="'+key+'" value="'+k.e(value)+'" '+attrs+'></label>';
}
import {framing} from "./framing.js";
export function editLinks(k){
  const u=k.s.me, props=u.social||{};
  k.modal("Giới thiệu và liên kết",k.form("connections",
    `<label>Giới thiệu<textarea maxlength="350" rows="3" name="bio" placeholder="Đôi dòng về bạn">${k.e(props.bio)}</textarea></label>
    ${field(k,"zalo","Số điện thoại Zalo",props.zalo,"type=tel maxlength=30 inputmode=tel")}
    ${["facebook","tiktok","x"].map((site,i)=>field(k,site,["Facebook","TikTok","X"][i],props[site],'autocomplete=off maxlength=160 placeholder="Tên tài khoản hoặc liên kết"')).join("")}
    <label class="privacy-toggle"><input type=checkbox name=private ${props.private?"checked":""}>Hồ sơ riêng tư</label>
    <small>Khi công khai, tên, giới thiệu, số Zalo và các liên kết bạn điền sẽ hiển thị với người khác. Khi để riêng tư, khách chỉ thấy vai trò và vẫn có thể nhắn trên web.</small>`,
    "Lưu hồ sơ"));
}
export function contact(k,person,order,support){
  const {e,icon,modal,s,close}=k;
  const p=person.social||{};
  const message=order?"Chào bạn, tôi đã mua "+order.name+".\nMã hàng: "+(order.sku||order.id)+"\nMã đơn: "+order.id+"\nhttps://noxeras.xyz/noel/shop?acc="+encodeURIComponent(order.item):"";
  const links=[["Facebook","facebook","https://www.facebook.com/"],["TikTok","tiktok","https://www.tiktok.com/@"],["X","x","https://x.com/"]];
  const mine=person.code===s.me.code;
  modal(order?"Liên hệ người bán":"Hồ sơ công khai",`<div class="seller-contact stack">
    <div class="member-cover"><img alt="Ảnh bìa" src="/assets/noel/img/n.svg"></div>
    <div class="seller-name"><i><img alt="Ảnh đại diện" src="/assets/noel/img/n.svg"></i><div><b>${e(person.name)}</b><small>${person.channel==="dev"?"DEV":person.channel?"Admin":"Thành viên"}</small></div></div>
    ${p.bio?'<p class="bio-text">'+e(p.bio)+'</p>':""}
    ${links.map(([title,field,base])=>p[field]?'<a class="social-row" target="_blank" rel="noopener noreferrer" href="'+base+encodeURIComponent(p[field])+'">'+mark(field)+title+' · @'+e(p[field])+icon("arrow-up-right")+'</a>':"").join("")}
    ${message?'<label>Tin nhắn soạn sẵn<textarea data-copyable readonly rows="4">'+e(message)+'</textarea></label>':""}
    ${!mine&&person.channel?'<button type="button" class="primary" id="web-message">'+icon("mail")+'Nhắn riêng trên web</button>':""}
    ${p.zalo?'<a class="zalo-link" rel="noopener noreferrer" target="_blank" href="https://zalo.me/'+encodeURIComponent(p.zalo)+'">'+mark("zalo")+'Zalo · '+e(p.zalo)+icon("arrow-up-right")+'</a>':"<small>Chưa có số Zalo công khai.</small>"}
    ${p.zalo&&message?'<small role="status">Bấm Zalo để sao chép lời nhắn, sau đó dán và gửi.</small>':""}</div>`);
  if(person.social)for(const cover of [true,false]){
    const img=k.$(cover?".seller-contact .member-cover img":".seller-contact .seller-name img");
    k.api.api("memberPhoto",{code:person.code,cover}).then(data=>{
      if(!img?.isConnected||!data.image)return;
      img.onload=()=>{img.classList.add("loaded");framing(img,data.crop)};
      img.src="data:image/webp;base64,"+data.image;
    }).catch(()=>{});
  }
  const send=k.$("#web-message");
  if(send)send.onclick=()=>{close();support.direct(person.channel,message)};
  const zalo=k.$(".zalo-link");
  if(zalo && message)zalo.onclick=async()=>{
    const status=k.$(".seller-contact [role=status]");
    try{
      await navigator.clipboard.writeText(message);
      status.textContent="Đã sao chép. Dán tin nhắn vào Zalo để gửi.";
    }catch{
      const field=k.$(".seller-contact textarea");
      field?.select();
      status.textContent="Không sao chép tự động được. Hãy sao chép lời nhắn phía trên.";
    }
  };
}
