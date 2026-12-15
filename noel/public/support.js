import {ask} from "./controls.js";
import {adjust} from "./adjust.js";
// Only authenticated API calls can read/send messages or retrieve attachments.
export function createSupport({api, state, login, icon, e}) {
  const host = document.createElement("div");
  host.id = "support-widget";
  host.innerHTML = '<button type="button" class="support-toggle" aria-label="Chat hỗ trợ" aria-expanded="false">'+icon("headphones")+'<span>Hỗ trợ</span></button><aside class="support-panel" aria-label="Chat hỗ trợ" hidden><div class="support-head"><div><b>Hỗ trợ Noxeras</b><small>Trò chuyện riêng với đội ngũ</small></div><button type="button" class="support-close" aria-label="Đóng">'+icon("x")+'</button></div><div class="support-body"></div></aside>';
  document.body.append(host);
  const panel=host.querySelector("aside"), toggle=host.querySelector(".support-toggle"), body=host.querySelector(".support-body");
  let asCustomer=false,channel="", people=[], selected="", identity="", timer, generation=0, open=false, busy=false, last="", inboxLast="", loading=false, draftKey;
  const isStaff=()=>!asCustomer && !!(state()?.admin || state()?.editor);
  const uid=()=>state()?.me?.uid || "";
  const target=()=>isStaff() ? selected : uid();
  const showError=err=>{const n=body.querySelector(".support-error"); if(n)n.textContent=err.expired?"Phiên đã hết hạn. Đăng nhập lại để tiếp tục.":err.message || "Chưa kết nối được. Thử lại.";};
  function roster(list=state()?.staff) {
    people=list || [];
    if(isStaff()||!uid())return '<div class="support-staff">'+people.map(a=>'<span><b class="role role-'+(a.role==="DEV"?"dev":"admin")+'">'+e(a.role)+'</b> '+e(a.name)+'</span>').join("")+'</div>';
    const chosen=people.find(a=>a.id===channel);
    return '<div class="staff-picker"><button type="button" aria-expanded="false" data-staff-menu>'+icon("headphones")+'<span>Chọn quản trị viên<small>'+e(chosen?chosen.role+" · "+chosen.name:"Hộp thư chung")+'</small></span>'+icon("chevron-down")+'</button>'+
      '<div hidden class="staff-choices"><button type="button" data-channel="">Hộp thư chung</button>'+
      people.map(a=>'<button type="button" data-channel="'+e(a.id)+'"><b class="role role-'+(a.role==="DEV"?"dev":"admin")+'">'+e(a.role)+'</b> '+e(a.name)+(channel===a.id?icon("check"):"")+'</button>').join("")+'</div></div>';
  }
  function refreshPeople(staff){
    if(!staff||JSON.stringify(staff)===JSON.stringify(people))return;
    const node=body.querySelector(".staff-picker,.support-staff");
    if(node)node.outerHTML=roster(staff);
  }
  body.addEventListener("click",event=>{
    const menu=event.target.closest("[data-staff-menu]");
    if(menu){
      const list=body.querySelector(".staff-choices");
      list.hidden=!list.hidden;menu.setAttribute("aria-expanded",String(!list.hidden));return;
    }
    const pick=event.target.closest("[data-channel]");
    if(!pick || busy)return;
    const f=body.querySelector("form");
    if(f&&(f.text.value.trim()||f.image.files.length))return showError({message:"Gửi hoặc xóa tin đang soạn trước khi đổi người hỗ trợ."});
    channel=pick.dataset.channel;
    layout();refresh();
  });
  function layout() {
    generation++; last=""; inboxLast=""; busy=false; loading=false; draftKey=undefined;
    body.innerHTML=roster(people.length?people:state()?.staff)+'<div class="support-error" role="status"></div>';
    if(!uid()) {
      body.insertAdjacentHTML("beforeend",'<div class="support-empty"><p>Đăng nhập để gửi tin nhắn và ảnh riêng tư.</p><button type="button" class="primary support-login">Đăng nhập</button></div>');
      body.querySelector(".support-login").onclick=()=>{hide();login();};return;
    }
    if(isStaff()&&!selected) {
      body.insertAdjacentHTML("beforeend",'<div class="support-title">Hộp thư khách hàng</div><div class="support-inbox"><div class="support-empty"><span class="spinner"></span> Đang tải hộp thư…</div></div>');
    } else {
      body.insertAdjacentHTML("beforeend",(isStaff()?'<button type="button" class="support-back">'+icon("chevron-left")+' Hộp thư khách hàng</button>':'')+'<div class="support-title support-person"></div><div class="support-messages" role="log" aria-live="polite"><div class="support-empty"><span class="spinner"></span> Đang tải tin nhắn…</div></div><form class="support-form"><textarea name="text" rows="2" maxlength="1800" placeholder="Nhập tin nhắn…" aria-label="Tin nhắn"></textarea><div class="support-tools"><label class="support-file">'+icon("plus")+' Ảnh<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label><small class="support-filename"></small><button type="submit" class="primary">Gửi</button></div></form>');
      body.querySelector(".support-back")?.addEventListener("click",()=>{selected="";channel="";layout();refresh();});
      const f=body.querySelector("form");
      f.addEventListener("submit",send);
      f.image.addEventListener("change",()=>{f.querySelector(".support-filename").textContent=f.image.files[0]?.name || "";draftKey=undefined;});
      f.text.addEventListener("input",()=>{draftKey=undefined;});
    }
  }
  function update() {
    const next=uid()+":"+isStaff();
    if(next!==identity){identity=next;selected="";channel="";people=[]; if(open){layout();refresh();}}
  }
  function show() {
    open=true;toggle.setAttribute("aria-expanded","true");panel.hidden=false;identity=uid()+":"+isStaff();layout();refresh();clearInterval(timer);
    timer=setInterval(()=>{if(!document.hidden)refresh();},8000);
  }
  function hide(){asCustomer=false;open=false;generation++;clearInterval(timer);toggle.setAttribute("aria-expanded","false");panel.hidden=true;body.replaceChildren();selected="";last="";channel="";people=[];}
  toggle.onclick=()=>open?hide():show();host.querySelector(".support-close").onclick=hide;
  const date=t=>new Date(t).toLocaleString("vi-VN",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
  async function refresh(force=false) {
    if(!open || !uid() || loading || (busy&&!force))return;
    const g=generation;loading=true;
    try {
      if(isStaff()&&!selected) {
        const {threads,staff}=await api("chat-list"); if(g!==generation)return;
        refreshPeople(staff);showError({message:" "});
        const key=JSON.stringify(threads);if(key===inboxLast)return;inboxLast=key;
        const inbox=body.querySelector(".support-inbox");
        inbox.innerHTML=threads.map(t=>'<button type="button" class="support-thread" data-uid="'+e(t.uid)+'" data-inbox="'+e(t.channel)+'"><span><b>'+(t.channel?"Riêng · ":"Chung · ")+e(t.name)+'</b><small>'+e(t.preview || "Tin nhắn")+'</small></span><span><small>'+date(t.updatedAt)+'</small>'+(t.waiting?'<b class="waiting">Chờ trả lời</b>':'')+'</span></button>').join("")||'<div class="support-empty">Chưa có tin nhắn từ khách hàng.</div>';
        inbox.querySelectorAll("button").forEach(b=>b.onclick=()=>{selected=b.dataset.uid;channel=b.dataset.inbox||"";layout();refresh();});
      } else {
        const {messages,name,staff}=await api("chat-read",{asCustomer,channel,uid:target()});
        if(g!==generation)return;
        refreshPeople(staff);showError({message:" "});
        body.querySelector(".support-person").textContent=isStaff()?name:channel?"Trò chuyện riêng":"Đội ngũ hỗ trợ đều có thể xem";
        const key=JSON.stringify(messages.map(m=>[m.id,m.at]));if(key===last)return;last=key;
        const list=body.querySelector(".support-messages"), stick=list.scrollHeight-list.scrollTop-list.clientHeight<90 || !list.querySelector(".support-message");
        const existing=new Map(Array.from(list.querySelectorAll("[data-message]")).map(n=>[n.dataset.message,n]));
        const nodes=messages.map(m=>{
          if(existing.has(m.id))return existing.get(m.id);
          const n=document.createElement("article");n.className="support-message "+(m.mine?"mine":"");n.dataset.message=m.id;
          n.innerHTML='<div class="support-meta"><b>'+e(m.name)+'</b> '+(m.role!=="CUSTOMER"?'<span class="role role-'+(m.role==="DEV"?"dev":"admin")+'">'+e(m.role)+'</span>':'')+' <small>'+date(m.at)+'</small></div><div class="support-bubble">'+(m.text?'<div class="support-text">'+e(m.text)+'</div>':'')+(m.image?'<button type="button" class="support-picture">Xem ảnh</button>':'')+'</div>';
          if(m.image)n.querySelector("button").onclick=async ev=>{
            const btn=ev.currentTarget;btn.disabled=true;btn.setAttribute("aria-busy","true");
            try{const data=await api("chat-image",{asCustomer,channel,uid:target(),id:m.image});if(g!==generation)return; if(!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(data.image))throw Error("Ảnh không hợp lệ.");const img=document.createElement("img");img.alt="Ảnh đính kèm";img.src=data.image;img.className="support-image";btn.replaceWith(img);}
            catch(err){btn.disabled=false;btn.removeAttribute("aria-busy");showError(err);}
          };
          if(state()?.admin && isStaff() && m.role==="CUSTOMER"){
            const del=document.createElement("button");
            del.className="remove-chat";del.type="button";del.textContent="Xóa";
            del.onclick=async()=>{
              if(!await ask("Xóa tin nhắn này cho cả hai bên?")||g!==generation)return;
              del.disabled=true;
              try{await api("chat-delete",{uid:target(),channel,id:m.id});if(g===generation)await refresh(true)}
              catch(error){del.disabled=false;showError(error)}
            };
            n.querySelector(".support-meta").append(del);
          }
          return n;
        });
        if(nodes.length)list.replaceChildren(...nodes);else list.innerHTML='<div class="support-empty">Xin chào! Bạn cần hỗ trợ gì hôm nay?</div>';
        if(stick)list.scrollTop=list.scrollHeight;
      }
      showError({message:" "});
    }catch(err){if(g===generation)showError(err);}
    finally{if(g===generation)loading=false;}
  }
  async function compress(file) {
    if(!file || !["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024)throw Error("Chọn ảnh JPG, PNG hoặc WebP dưới 8 MB.");
    const bitmap=await createImageBitmap(file);try{
      const ratio=Math.min(1,960/Math.max(bitmap.width,bitmap.height)),c=document.createElement("canvas");
      c.width=Math.max(1,Math.round(bitmap.width*ratio));c.height=Math.max(1,Math.round(bitmap.height*ratio));
      c.getContext("2d").drawImage(bitmap,0,0,c.width,c.height);
      for(const q of [.78,.6,.4]){const s=c.toDataURL("image/webp",q).split(",")[1];if(s.length<=400000)return s;}
      throw Error("Ảnh quá lớn.");
    }finally{bitmap.close();}
  }
  async function send(ev) {
    ev.preventDefault();ev.stopPropagation();
    if(busy)return;
    const f=ev.currentTarget,g=generation,btn=f.querySelector("button[type=submit]");
    const text=f.text.value.trim(),file=f.image.files[0];if(!text&&!file)return;
    busy=true;btn.disabled=true;btn.setAttribute("aria-busy","true");f.text.disabled=f.image.disabled=true;
    try {
      if(file&&!await ask("Ảnh sẽ được gửi tới Google Vision để kiểm tra nội dung trước khi gửi. Không gửi mật khẩu hoặc giấy tờ cá nhân. Tiếp tục?"))return;
      const chosen=file?await adjust(file,"original"):null;
      if(file&&(!chosen||!f.isConnected))return;
      const image=chosen?await compress(chosen):undefined;
      if(g!==generation)return;
      draftKey??=crypto.randomUUID();
      await api("chat-send",{asCustomer,channel,uid:target(),key:draftKey,text,image});
      if(g!==generation)return;
      f.reset();draftKey=undefined;f.querySelector(".support-filename").textContent="";await refresh(true);
    } catch(err){if(g===generation)showError(err);}
    finally{if(g===generation){busy=false;btn.disabled=false;btn.removeAttribute("aria-busy");f.text.disabled=f.image.disabled=false;}}
  }
  function direct(id,message){
    if(open && (busy || body.querySelector("textarea")?.value.trim() || body.querySelector("input[type=file]")?.files.length))
      return showError({message:"Bạn còn tin chưa gửi. Hãy hoàn thành tin này trước."});
    asCustomer=true;channel=id;selected="";people=[];
    show();
    const field=body.querySelector("textarea");
    if(field){field.value=message;field.focus();}
  }
  return {show,hide,update,direct};
}
