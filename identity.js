const clientID='971947846929-as186hmb8lmv293t79fgf4lrhp215kka.apps.googleusercontent.com'
const publicSite='0x4AAAAAAFy8pCjf3xX4v_aO'
const libraries=new Map()
function loadScript(src){
 if(!libraries.has(src))libraries.set(src,new Promise((ok,no)=>{
  const el=document.createElement('script')
  el.src=src;el.async=true;el.onload=ok;el.onerror=()=>{libraries.delete(src);no()}
  document.head.append(el)
 }))
 return libraries.get(src)
}
let gis,widget,checkTimer
async function googleOptions(){
 modal('<h2>Đăng nhập khác</h2><div id="provider">Đang tải Google…</div>'+legal)
 const box=$('provider')
 const fallback=()=>{if(box.isConnected&&!box.querySelector('iframe'))box.innerHTML=btn('google','<img alt="" width="21" src="/google.svg"> Tiếp tục với Google','google')}
 try{
  setTimeout(fallback,5500)
  await loadScript('https://accounts.google.com/gsi/client')
  if(!box.isConnected||!sheet.open)return
  if(!gis){
   gis=window.google.accounts.id
   gis.initialize({client_id:clientID,auto_select:false,callback:r=>{
    if(!r.credential||!sheet.open||!$('provider'))return
    sheet.close();run(()=>sign('google',{credential:r.credential}))
   }})
  }
  box.replaceChildren()
  gis.renderButton(box,{theme:'outline',size:'large',shape:'pill',locale:'vi',text:'continue_with',width:Math.max(180,Math.min(360,box.clientWidth-4))})
 }catch{fallback()}
}
const criteria=name=>[/^[A-Za-z][A-Za-z0-9_]*$/.test(name)&&!name.includes('__')&&!name.endsWith('_')&&!/^(?:admin|support|noxeras|moderator|system)(?:_|$)/i.test(name),name.length>=3&&name.length<20]
function checkID(){
 const field=$('handle')
 if(!field)return
 const name=field.value
 clearTimeout(checkTimer)
 const [format,length]=criteria(name)
 function mark(id,state,label){
  const el=$(id);el.className=state;el.textContent=({pass:'✓ ',fail:'× ',wait:'○ '})[state]+label
 }
 const state=valid=>name?valid?'pass':'fail':'wait'
 mark('format',state(format),'Bắt đầu bằng chữ cái, dùng A–Z, 0–9 hoặc một dấu _ giữa các phần')
 mark('length',state(length),'Từ 3 đến 19 ký tự · '+name.length+'/19')
 mark('available','wait',format&&length?'Đang kiểm tra ID…':'ID chưa được sử dụng')
 $('signup').disabled=true
 if(!format||!length)return
 checkTimer=setTimeout(async()=>{
  if(!ready){if(field.isConnected&&!loadFailed)checkID();else if(field.isConnected)mark('available','fail','Không thể kết nối. Hãy tải lại.');return}
  try{
   const r=await api.player('check',name)
   if(!field.isConnected||field.value!==name)return
   mark('available',r.available?'pass':'fail',r.available?'ID còn trống':'ID đã được dùng. Hãy nhập ID khác.')
   $('signup').disabled=!r.available
  }catch{
   if(field.isConnected&&field.value===name)mark('available','fail','Chưa kiểm tra được. Chạm để thử lại.')
  }
 },450)
}
async function registration(){
 const field=$('handle')
 field.oninput=checkID;$('available').onclick=checkID;checkID()
 try{
  await loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit')
  if(!field.isConnected)return
  widget=turnstile.render('#protect',{sitekey:publicSite,theme:'dark',size:'flexible',action:'new_player',language:'vi'})
 }catch{if(field.isConnected)$('protect').textContent='Không tải được bước bảo vệ. Hãy tải lại trang.'}
}
function gender(label,male){
 const hair=male?'M6 11V8a6 6 0 0 1 12 0v3M6 8l5-3 7 3':'M4 15L6 7a6 6 0 0 1 12 0l2 8-4 1M4 15l4 1M7 9q4 0 6-4l4 4'
 return '<label><input type="radio" name="gender" value="'+label+'"><span><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="'+hair+'M7 9q0 6 5 6t5-6M3 22q0-5 9-5t9 5"/></svg>'+label+'</span></label>'
}
