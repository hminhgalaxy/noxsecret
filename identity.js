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
let gis,checkTimer
async function googleOptions(){
 modal('<h2>Đăng nhập khác</h2><div id="provider">Đang tải Google</div>'+legal)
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
  gis.renderButton(box,{theme:'filled_black',size:'large',shape:'rectangular',locale:'vi',text:'continue_with',width:Math.max(180,Math.min(360,box.clientWidth-4))})
 }catch{fallback()}
}
const criteria=name=>[/^[A-Za-z][A-Za-z0-9]{2,}$/.test(name)&&!/^(?:admin|support|noxeras|moderator|system)$/i.test(name),name.length<20]
function checkID(){
 const field=$('handle')
 if(!field)return
 const name=field.value
 clearTimeout(checkTimer)
 const [format,length]=criteria(name)
 function mark(id,state,label){
  const el=$(id);el.className=state;el.innerHTML=icon(state)+'<span>'+label+'</span>'
 }
 const state=valid=>name?valid?'pass':'fail':'wait'
 mark('format',state(format),'Phù hợp với Noxeras')
 mark('length',state(length),'Dưới 20 ký tự')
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
function registration(){
 $('handle').oninput=checkID
 $('available').onclick=checkID
 checkID()
}
function gender(label,male){
 return '<label><input type="radio" name="gender" value="'+label+'"><span>'+icon(male?'male':'female')+label+'</span></label>'
}
