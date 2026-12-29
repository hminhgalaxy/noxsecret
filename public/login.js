const clientID='971947846929-as186hmb8lmv293t79fgf4lrhp215kka.apps.googleusercontent.com'
const publicSite='0x4AAAAAAFy8pCjf3xX4v_aO'
const libraries=new Map()
function loadScript(src){
 if(!libraries.has(src))libraries.set(src,new Promise((ok,no)=>{
  const el=document.createElement('script');el.src=src;el.async=true;el.onload=ok;el.onerror=()=>{libraries.delete(src);no(Error('Script not available'))};document.head.append(el)
 }))
 return libraries.get(src)
}
async function validateCaptcha(token){const r=await fetch('/api/vault?op=challenge',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({token})});const b=await r.json().catch(()=>({}));if(!r.ok||!b.nonce)throw Error(b.message||'Chưa xác minh được');return b.nonce}
export async function login(box,done){
 const message=box.querySelector('p'),retry=box.querySelector('button'),vendor=box.querySelector('section'),puzzle=box.querySelector('aside')
 let widget,started=false,alive=true
 const live=()=>alive&&box.isConnected&&!box.hidden
 const fail=(msg='Chưa thể đăng nhập. Vui lòng thử lại.')=>{
   if(!live())return
   message.textContent=msg;retry.hidden=false;retry.textContent='Thử lại';vendor.hidden=true;retry.onclick=()=>location.reload()
 }
 const timeout=setTimeout(()=>fail('Không thể tải xác minh. Kiểm tra kết nối rồi thử lại.'),18000)
 const cleanup=new MutationObserver(()=>{
  if(live())return
  alive=false;cleanup.disconnect();clearTimeout(timeout);if(widget!==undefined&&window.turnstile)window.turnstile.remove(widget)
 })
 cleanup.observe(box,{attributes:true,attributeFilter:['hidden']})
 try{
  await loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit')
  if(!live())return
  clearTimeout(timeout)
  message.textContent='Hoàn tất xác minh để tiếp tục.'
  widget=window.turnstile.render(puzzle,{
   sitekey:publicSite,action:'login',language:'vi',theme:'dark',size:puzzle.clientWidth<300?'compact':'flexible',
   'error-callback':()=>fail(),'expired-callback':()=>fail(),'timeout-callback':()=>fail(),
   callback:async token=>{
    if(!live()||started)return
    started=true;message.textContent='Đang xác minh…'
    try{
     const nonce=await validateCaptcha(token)
     if(!live())return
     if(widget!==undefined){window.turnstile.remove(widget);widget=undefined}
     puzzle.hidden=true
     await loadScript('https://accounts.google.com/gsi/client')
     if(!live())return
     vendor.hidden=false;retry.hidden=true
     const gis=window.google?.accounts?.id
     if(!gis)throw Error('Không thể tải Google. Hãy mở noxeras.xyz bằng Chrome rồi thử lại.')
     gis.initialize({client_id:clientID,auto_select:false,nonce,ux_mode:'popup',callback:async r=>{
      if(!live()||!r.credential)return
      vendor.hidden=true;message.textContent='Đang đăng nhập…'
      try{await done({credential:r.credential})}catch(e){fail(e?.message||'Tài khoản không được cấp quyền')}
     }})
     gis.renderButton(vendor,{theme:'filled_black',size:'large',shape:'rectangular',locale:'vi',text:'continue_with',width:Math.max(180,Math.min(360,Math.floor(vendor.clientWidth)))})
     message.textContent='Chọn tài khoản Google để vào studio.'
    }catch(e){fail(e?.message||'Không thể tải Google. Vui lòng thử lại.')}
   }
  })
 }catch(e){fail()}
}
