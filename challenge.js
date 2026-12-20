let pendingCheck
function cancelChallenge(){
 const state=pendingCheck
 pendingCheck=null
 if(!state)return
 clearTimeout(state.timer)
 if(state.widget!==undefined&&window.turnstile)turnstile.remove(state.widget)
}
document.getElementById('sheet').addEventListener('close',()=>{
 if(!sheet.open)cancelChallenge()
})
function verifyGoogle(){
 challengeLogin(async token=>{
  const check=$('checkLogin')
  try{
   await api.player('verify','',{token})
   if(check?.isConnected&&sheet.open&&page==='login')googleOptions()
  }catch(e){
   if(check?.isConnected&&sheet.open){sheet.close();problem(e)}
  }
 },true)
}
async function challengeLogin(done,google=false){
 if(!ready||busy)return notice('Đang kết nối. Hãy thử lại sau giây lát.')
 cancelChallenge()
 const state=pendingCheck={}
 modal('<section id="checkLogin"><div class="shield">'+icon('verified')+'</div><h2>Xác minh đăng nhập</h2><p id="checkStatus" role="status">Đang tải bước xác minh</p><div id="loginPuzzle"></div><button id="retryCheck" hidden>Thử lại</button></section>')
 const box=$('loginPuzzle'),status=$('checkStatus'),retry=$('retryCheck')
 const valid=()=>pendingCheck===state&&box.isConnected&&sheet.open&&page==='login'
 function failed(){
  if(!valid())return
  status.textContent='Chưa xác minh được. Vui lòng thử lại.'
  retry.hidden=false
 }
 retry.onclick=()=>challengeLogin(done,google)
 state.timer=setTimeout(failed,18000)
 try{
  await loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit')
  if(!valid())return
  status.textContent='Hoàn tất xác minh để tiếp tục'
  state.widget=turnstile.render(box,{
   sitekey:publicSite,action:'login',theme:'dark',language:'vi',
   size:box.clientWidth<300?'compact':'flexible',
   'error-callback':failed,'expired-callback':failed,'timeout-callback':failed,
   callback:token=>{
    if(!valid()||!token)return
    status.textContent='Đang xác minh'
    cancelChallenge()
    if(!google)sheet.close()
    done(token)
   }
  })
 }catch{failed()}
}
