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

const config={
  apiKey: "AIzaSyDNGa1YNLJk1n5C_cxCqsGlx7_hP7DjetA",
  authDomain: "noxgalaxy-2cd71.firebaseapp.com",
  projectId: "noxgalaxy-2cd71",
  appId: "1:632801709671:web:d239eb4bc8e0f7acab4ec2",
}

let pending, auth, sdk, gis
async function prepare(){
 const [app,lib]=await Promise.all([
  import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
  import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')
 ])
 sdk=lib
 auth=lib.initializeAuth(app.initializeApp(config,'news'),{persistence:lib.inMemoryPersistence,popupRedirectResolver:lib.browserPopupRedirectResolver})
 auth.languageCode='vi'
}
export async function login(box,done){
 const message=box.querySelector('p'),button=box.querySelector('button'),vendor=box.querySelector('section')
 let widget,started=false
 const live=()=>box.isConnected&&!box.hidden
 const fail=()=>{
   if(!live()||started)return
   message.textContent='Chưa thể đăng nhập. Kiểm tra kết nối hoặc cho phép cửa sổ Google rồi thử lại.'
   button.hidden=false;button.textContent='Thử lại';vendor.hidden=true
   button.onclick=()=>location.reload()
 }
 const timeout=setTimeout(fail,18000)
 const cleanup=new MutationObserver(()=>{
  if(live())return
  cleanup.disconnect()
  clearTimeout(timeout)
  if(widget!==undefined)window.turnstile.remove(widget)
  pending=null
 })
 cleanup.observe(box,{attributes:true,attributeFilter:['hidden']})
 try{
  await Promise.all([loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'),auth?null:prepare()])
  if(!live())return
  clearTimeout(timeout)
  message.textContent='Hoàn tất xác minh để tiếp tục.'
  widget=turnstile.render(box.querySelector('aside'),{
   sitekey:publicSite,action:'login',language:'vi',theme:'light',size:box.clientWidth<300?'compact':'flexible',
   'error-callback':fail,'expired-callback':fail,'timeout-callback':fail,
   callback:async token=>{
    if(!live())return
    message.textContent='Chọn tài khoản Google để tham gia.'
    const sign=async credential=>{
     if(started||!live())return
     started=true;button.hidden=true;vendor.hidden=true;message.textContent='Đang đăng nhập…'
     try{
      const result=credential?await sdk.signInWithCredential(auth,sdk.GoogleAuthProvider.credential(credential)):await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider())
      if(live())await done({credential:await result.user.getIdToken(),token})
     }catch(e){started=false;fail();if(e?.message==='Tài khoản không được cấp quyền')message.textContent='Tài khoản Google này chưa được cấp quyền truy cập.'}finally{await sdk.signOut(auth).catch(()=>{})}
    }
    pending=sign
    button.hidden=false;button.textContent='Tiếp tục với Google';button.onclick=()=>sign()
    try{
     await loadScript('https://accounts.google.com/gsi/client')
     if(!live()||started)return
     if(!gis){
      gis=window.google.accounts.id
      gis.initialize({client_id:clientID,auto_select:false,callback:r=>{if(r.credential)pending?.(r.credential)}})
     }
     gis.renderButton(vendor,{theme:'outline',size:'large',locale:'vi',text:'continue_with',width:Math.min(360,box.clientWidth)})
     if(vendor.querySelector('iframe'))button.textContent='Mở cửa sổ Google khác'
    }catch{}
   }
  })
 }catch{fail()}
}
