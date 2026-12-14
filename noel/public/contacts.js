import {framing} from "./framing.js";
export function editLinks(k){
  const u=k.s.me, props=u.social||{};
  k.modal("Giới thiệu và liên kết",k.form("connections",
    `<label>Giới thiệu<textarea maxlength="350" rows="3" name="bio" placeholder="Đôi dòng về bạn">${k.e(props.bio)}</textarea></label>
    ${k.input("zalo","Số điện thoại Zalo",props.zalo,"type=tel maxlength=30 inputmode=tel")}
    ${["facebook","tiktok","x"].map((site,i)=>k.input(site,["Facebook","TikTok","X"][i],props[site],'autocomplete=off maxlength=160 placeholder="Tên tài khoản hoặc liên kết"')).join("")}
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
    ${links.map(([title,field,base])=>p[field]?'<a class="social-row" target="_blank" rel="noopener noreferrer" href="'+base+encodeURIComponent(p[field])+'">'+title+' · @'+e(p[field])+icon("arrow-up-right")+'</a>':"").join("")}
    ${message?'<label>Tin nhắn soạn sẵn<textarea data-copyable readonly rows="4">'+e(message)+'</textarea></label>':""}
    ${!mine&&person.channel?'<button type="button" class="primary" id="web-message">'+icon("mail")+'Nhắn riêng trên web</button>':""}
    ${p.zalo?'<a class="zalo-link" rel="noopener noreferrer" target="_blank" href="https://zalo.me/'+encodeURIComponent(p.zalo)+'">Zalo · '+e(p.zalo)+icon("arrow-up-right")+'</a>':"<small>Chưa có số Zalo công khai.</small>"}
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
