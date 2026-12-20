'use strict'
const $=id=>document.getElementById(id),screenEl=$('screen'),sheet=$('sheet')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const slots=[0,1,2],key=i=>'nx.beta.slot.'+i
let activeUID,api,ready=false,busy=false,active=-1,target=-1,page='accounts',game,loadFailed=false
function read(k){try{return localStorage.getItem(k)}catch{return null}}
function write(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}}
function saved(i){try{return JSON.parse(read(key(i)))}catch{return null}}
function current(i){return api?.user(i)}
function person(i){
 const u=current(i)
 if(!u)return saved(i)
 const item={name:u.displayName||u.email?.split('@')[0]||'Người chơi',uid:u.uid}
 write(key(i),JSON.stringify(item))
 return item
}
const list=()=>slots.filter(i=>person(i))
const free=()=>slots.find(i=>!person(i))
function notice(msg){
 const n=$('notice');n.textContent=msg;n.hidden=false
 clearTimeout(notice.timer);notice.timer=setTimeout(()=>n.hidden=true,5200)
}
function modal(html){
 sheet.classList.toggle('dateSheet',html.includes('id="wheels"'))
 sheet.querySelector('article').innerHTML=html.replace('<h2>','<h2 id="sheetTitle">')
 if(!sheet.open)sheet.showModal()
}
function btn(action,label,cls=''){return '<button type="button" class="'+cls+'" data-go="'+action+'">'+label+'</button>'}
const title=(heading,back='accounts')=>'<div class="title">'+btn(back,icon('back')+'<span class="sr">Quay lại</span>','back')+'<h1>'+heading+'</h1></div>'
const legal='<p>Khi tiếp tục, bạn đồng ý với <a href="/dieu-khoan">Điều khoản</a> và đã đọc <a href="/quyen-rieng-tu">Quyền riêng tư</a>.</p>'
const email='<label>Email<input type="email" name="email" required maxlength="254" placeholder="ban@example.com" autocomplete="email"></label>'
function account(i,manage=false){
 const u=person(i)
 return btn((manage?'manage:':'pick:')+i,'<span class="avatar">'+esc(Array.from(u.name)[0]||'N')+'</span><div>'+esc(u.name)+'<p>'+(!ready?'Đang kiểm tra…':current(i)?(i===active?'Đang dùng':'Đã đăng nhập'):'Đã đăng xuất')+'</p></div><span>'+(manage?icon('trash'):icon('right'))+'</span>','account')
}
function accounts(manage=false){
 const ids=list()
 const hero='<div class="hero"><div class="art"><span class="stars"></span><img src="/orbit.svg" alt=""><i class="comet"></i></div><h1>NOXERAS</h1><small>BETA</small></div>'
 const options=free()!==undefined?btn('login',ids.length?'Thêm tài khoản':'Đăng nhập','primary')+btn('register','Tạo tài khoản'):'<p>Đã lưu 3 tài khoản. Gỡ một tài khoản để thêm tài khoản mới.</p>'
 return (ids.length?'':hero)+'<div class="stack">'+(ids.length?'<div class="between"><h2>'+(manage?'Quản lý tài khoản':'Tất cả tài khoản')+'</h2>'+btn(manage?'accounts':'manage',manage?'Xong':'Quản lý','text')+'</div>'+ids.map(i=>account(i,manage)).join(''):'')+(!manage?options:'<p>Gỡ khỏi thiết bị sẽ xóa tiến độ game trên trình duyệt này. Tài khoản vẫn còn.</p>')+(loadFailed?btn('reload','Thử kết nối lại'):'')+'</div>'
}
function authForm(mode){
 const reg=mode==='register',reset=mode==='reset'

 const fields=reg?`<div class="field"><label id="birthLabel">Ngày sinh *</label><button id="dateButton" type="button" aria-haspopup="dialog" aria-labelledby="birthLabel dateText"><span id="dateText">Chọn ngày sinh</span>${icon('calendar')}</button><input type="hidden" name="birthday" id="birthday"></div>
 <label>ID Noxeras *<input id="handle" name="name" autocomplete="username" autocapitalize="none" spellcheck="false" required placeholder="Không dùng tên thật" aria-describedby="checks"></label>
 <div id="checks" class="criteria" aria-live="polite"><div id="format"></div><div id="available"></div><div id="length"></div></div>
 <div><label>Giới tính (tùy chọn)</label><div class="gender">${gender('Nữ',false)}${gender('Nam',true)}<label><input type="radio" name="gender" value="" checked><span>Bỏ qua</span></label></div></div>`:reset?email:'<label>ID Noxeras hoặc email<input name="email" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Nhập ID hoặc email"></label>'
 const artwork='<div class="sky" aria-hidden="true"><img src="/sky.svg" alt=""><i class="comet"></i></div>'
 const password=`<div class="field"><label for="password">Mật khẩu${reg?' *':''}</label><div class="password">
 <input id="password" type="password" name="password" data-secret required minlength="${reg?8:1}" autocomplete="${reg?'new':'current'}-password" maxlength="128" spellcheck="false" autocapitalize="none" placeholder="${reg?'Ít nhất 8 ký tự':'Nhập mật khẩu'}">
 <button type="button" id="eye" aria-label="Hiện mật khẩu" aria-pressed="false">${icon('eye')}</button></div></div>`
 const consent=`<p class="hint">ID không có email khôi phục. Hãy lưu mật khẩu ở nơi an toàn.</p><div id="protect"></div>
 <label class="agree"><input type="checkbox" required><span>Tôi đồng ý với <a href="/dieu-khoan">Điều khoản</a> và đã đọc <a href="/quyen-rieng-tu">Quyền riêng tư</a>. Nếu dưới 18 tuổi, tôi đã được người giám hộ cho phép.</span></label>`
 const more=btn('reset','Quên mật khẩu?','text forgot')+'<div class="or">HOẶC</div>'+btn('options','Tùy chọn đăng nhập khác')+btn('register','Tạo tài khoản','text')
 return title(reg?'Tạo tài khoản':reset?'Khôi phục tài khoản':'Đăng nhập',reset?'login':'accounts')+
  (reset?'':artwork)+'<form>'+fields+(reset?'<p>Liên kết đặt lại mật khẩu chỉ dành cho tài khoản đã liên kết email.</p>':password)+(reg?consent:'')+
  '<button '+(reg?'id="signup" disabled':'')+' class="primary" type="submit">'+(reset?'Gửi liên kết':reg?'Tạo tài khoản':'Đăng nhập')+'</button>'+(reg||reset?'':more)+'</form>'

}
function home(profile){
 const u=person(active)
 let completed=0
 try{completed=JSON.parse(read('nx.sky.1.'+u.uid))?.claimed?.length||0}catch{}
 const body=profile?'<h1>Hồ sơ</h1>'+account(active)+'<p>'+esc(current(active).uid.startsWith('nxplayer_')?'@'+u.name:current(active).email)+'</p>'+btn('switch','Chuyển đổi tài khoản')+btn('settings','Cài đặt')+'<a class="assist" href="/support">Noxeras Support</a>'+btn('exit:'+active,'Đăng xuất','text'):'<div class="between"><h2>Chào, '+esc(u.name)+'</h2>'+btn('switch',icon('switch')+'<span class="sr">Đổi tài khoản</span>','icon')+'</div><div class="cover"><img src="/horizon.svg" alt="Đảo bay giữa biển mây"><div class="between"><h1>Quần đảo trên mây</h1><small>3D</small></div><p>31 đảo · 6 hành trình · Chơi đơn</p><progress max="30" value="'+completed+'"></progress><p>'+completed+' / 30 tinh thể</p></div>'+btn('play','▶　Vào chơi','primary')+btn('help','Cách chơi','text')
 return '<div class="stack">'+body+'<div class="tabs">'+btn('home','Trang chủ',profile?'':'current')+btn('news','Thông báo')+btn('profile','Tôi',profile?'current':'')+'</div></div>'
}
const paths={accounts:'/accounts',login:'/login',register:'/register',reset:'/forgot-password',home:'/home',profile:'/profile',manage:'/accounts/manage',options:'/login/options',play:'/play',settings:'/settings',news:'/notifications'}
function navigate(to,replace=false){
 if(location.pathname!==to)history[replace?'replaceState':'pushState']({nx:true},'',to)
}
function render(next,update=true){
 if(next&&typeof widget!=='undefined'&&window.turnstile){turnstile.remove(widget);widget=undefined}

 if(next)page=next
 if(['home','profile'].includes(page)&&!current(active))page='accounts'
 document.body.classList.toggle('start',page==='accounts'&&!list().length)
 screenEl.innerHTML=['home','profile'].includes(page)?home(page==='profile'):['login','register','reset'].includes(page)?authForm(page):accounts(page==='manage')
 if(next&&update)navigate(page==='accounts'&&!list().length?'/':paths[page])
 document.body.dataset.page=page
 if(page==='register')registration()
 if(next)scrollTo(0,0)
}
function changed(){
 if(busy)return
 if(active>=0&&(!current(active)||current(active).uid!==activeUID)){stop();sheet.close();active=-1;render('accounts')}
 else if(['accounts','manage','home','profile'].includes(page)){
  if(page==='accounts'&&!list().length&&screenEl.querySelector('.hero')&&!loadFailed)return
  render()
 }
}
function stop(){
 if(game){game.remove();game=null;document.querySelector('main').hidden=false}
}
function play(){
 if(!current(active))return render('accounts')
 game=document.createElement('iframe');game.src='/game.html#'+encodeURIComponent(current(active).uid);game.title='Quần đảo trên mây'
 navigate('/play')
 document.querySelector('main').hidden=true;document.body.append(game);game.focus()
}
function route(){
 const path=location.pathname
 const dest=Object.keys(paths).find(k=>paths[k]===path)||'accounts'
 stop();if(sheet.open)sheet.close()
 if(['home','profile','settings','news','play'].includes(dest)){
  if(!ready)return
  if(!current(active)){
   const i=Number(sessionStorage.getItem('nx.active')??-1)
   if(!current(i)){navigate('/accounts',true);render('accounts',false);return}
   active=i;activeUID=current(i).uid
  }
 }
 if(dest==='play'){render('home',false);play();return}
 if(dest==='options'){render('login',false);googleOptions();return}
 if(['settings','news'].includes(dest)){render(dest==='settings'?'profile':'home',false);actionFor(dest);return}
 render(dest,false)
}
addEventListener('popstate',route)
sheet.addEventListener('close',()=>{
 if(!sheet.open&&['/login/options','/settings','/notifications'].includes(location.pathname))navigate(paths[page],true)
})
addEventListener('message',e=>{if(game&&e.origin===location.origin&&e.source===game.contentWindow&&e.data==='leave'){stop();render('home')}})
function problem(e){
 if(page==='register'&&window.turnstile&&widget!==undefined)turnstile.reset(widget)
 const messages={'player/invalid':'ID không đúng định dạng. Hãy nhập lại.','player/taken':'ID đã có người dùng. Hãy chọn tên khác.','player/unknown':'ID hoặc mật khẩu chưa đúng.','player/challenge':'Vui lòng hoàn tất bước bảo vệ rồi thử lại.','player/weak':'Mật khẩu phải có ít nhất 8 ký tự.','player/unavailable':'Chưa kết nối được dịch vụ tài khoản.','auth/invalid-credential':'ID, email hoặc mật khẩu chưa đúng.','auth/wrong-password':'ID, email hoặc mật khẩu chưa đúng.','auth/user-not-found':'ID, email hoặc mật khẩu chưa đúng.','auth/email-already-in-use':'Email đã có tài khoản. Hãy đăng nhập hoặc đặt lại mật khẩu.','auth/too-many-requests':'Bạn đã thử nhiều lần. Vui lòng thử lại sau.','auth/popup-blocked':'Hãy cho phép cửa sổ bật lên rồi thử lại.','auth/popup-closed-by-user':'Bạn đã đóng cửa sổ Google.','auth/network-request-failed':'Không thể kết nối. Kiểm tra mạng rồi thử lại.','auth/unauthorized-domain':'Tên miền chưa được phép đăng nhập Google.','auth/user-disabled':'Tài khoản đã bị vô hiệu hóa.','auth/weak-password':'Hãy chọn mật khẩu mạnh hơn.'}
 notice(messages[e.code]||'Chưa thể hoàn tất. Vui lòng thử lại.')
}
async function run(fn){
 if(busy)return
 if(!ready)return notice(loadFailed?'Không tải được đăng nhập. Hãy tải lại trang.':'Đang kết nối, vui lòng thử lại sau giây lát.')
 busy=true
 const buttons=[...document.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true)
 try{await fn()}catch(e){problem(e)}finally{busy=false;buttons.forEach(b=>b.disabled=false);if(page==='register')checkID()}
}
async function sign(method,data={}){
 if(method==='reset'){
  try{await api.reset(data.email)}catch(e){if(e.code!=='auth/user-not-found')throw e}
  render('login');return notice('Nếu tài khoản phù hợp, bạn sẽ nhận được liên kết qua email.')
 }
 const i=target>=0&&!current(target)?target:free()
 if(i===undefined){render('manage');return notice('Hãy gỡ một tài khoản trước khi thêm.')}
 const result=await api.login(i,method,data)
 active=result.i;activeUID=current(active).uid
 if(method==='register'&&data.gender)write('nx.gender.'+current(active).uid,data.gender)
 if(result.profileFailed)notice('Đã tạo tài khoản nhưng chưa lưu được tên hiển thị.')
 target=-1;sessionStorage.setItem('nx.active',active);render('home')
}
screenEl.onsubmit=e=>{
 e.preventDefault()
 const data=Object.fromEntries(new FormData(e.target))
 if(page==='register'){
  if(!criteria(data.name).every(Boolean)||$('signup').disabled)return notice('Hãy nhập lại ID đạt đủ 3 tiêu chí.')
  data.token=data['cf-turnstile-response']
  if(!data.token)return notice('Vui lòng hoàn tất bước bảo vệ.')
  if(!data.birthday){$('dateButton').focus();return notice('Hãy chọn ngày sinh.')}
  const today=new Date(),birthday=new Date(data.birthday+'T00:00:00')
  if(!Number.isFinite(+birthday)||birthday>today)return notice('Hãy kiểm tra ngày sinh.')

  
  delete data.birthday
 }
 run(()=>sign(page,data))
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-go]');if(!b)return
 e.preventDefault();if(busy)return
 return actionFor(b.dataset.go)
})
function actionFor(command){
 const [action,id]=command.split(':'),i=Number(id)
 if(sheet.open)sheet.close()

 switch(action){
 case 'reload':return location.reload()
 case 'accounts':target=-1;active=-1;return render('accounts')
 case 'pick':
  if(!ready)return notice(loadFailed?'Hãy thử kết nối lại.':'Đang kiểm tra phiên đăng nhập.')
  if(current(i)){active=i;activeUID=current(active).uid;target=-1;sessionStorage.setItem('nx.active',active);return render('home')}
  target=i;return render('login')
 case 'manage':
  if(!id)return render('manage')
  return modal('<h2>'+esc(person(i).name)+'</h2>'+(current(i)?btn('exit:'+i,'Đăng xuất'):'')+btn('remove:'+i,'Gỡ khỏi thiết bị'))
 case 'remove':return modal('<h2>Gỡ tài khoản?</h2><p>Tiến độ trên thiết bị này sẽ bị xóa. Tài khoản Noxeras của bạn vẫn còn.</p>'+btn('forget:'+i,'Gỡ và xóa tiến độ')+btn('manage','Hủy'))
 case 'exit':case 'forget':
  return run(async()=>{
   const item=person(i)
   if(current(i))await api.logout(i)
   if(action==='forget'){write(key(i),null);write('nx.gender.'+item.uid,null);write('nx.sky.1.'+item.uid,null)}
   if(active===i)active=-1
   render('accounts')
  })
 case 'switch':return modal('<h2>Chuyển đổi tài khoản</h2>'+list().map(i=>account(i)).join('')+(free()!==undefined?btn('login','Thêm tài khoản'):'')+btn('manage','Quản lý tài khoản','text'))
 case 'options':navigate(paths.options);return googleOptions()
 case 'google':return run(()=>sign('google'))
 case 'settings':navigate(paths.settings);return modal('<h2>Cài đặt</h2><p>Giới tính trên thiết bị · '+esc(read('nx.gender.'+current(active).uid)||'Không chia sẻ')+'</p>'+btn('reset','Đặt lại mật khẩu')+btn('manage','Quản lý tài khoản')+'<a href="/quyen-rieng-tu">Quyền riêng tư</a>')
 case 'news':navigate(paths.news);return modal('<h2>Thông báo</h2><h3>Quần đảo trên mây đã mở</h3><p>Vượt qua sáu vùng đảo, thu thập tinh thể để mở thử thách cuối. Tiến độ lưu riêng trên trình duyệt này.</p>'+btn('play','Vào chơi','primary'))
 case 'help':return modal('<h2>Cách chơi</h2><p>Đi qua cầu và chạm các tinh thể. Mở bản đồ ở góc trên để quay lại đảo đã đến. Thu thập đủ 30 tinh thể rồi trở về trung tâm.</p><p>Kéo bên trái để đi, kéo xa để chạy. Vuốt bên phải để xoay camera. Chụm hai ngón để thu phóng.</p><p>Giữ ↑ để nhảy liên tục. Nhấn ••• ở cạnh dưới để nhảy múa, bật âm thanh hoặc rời đảo.</p><p>Máy tính dùng WASD, Space và E.</p>')
 case 'play':return play()
 default:render(action)
 }
}
route()
import('./auth.js').then(async mod=>{
 api=mod;await api.connect(changed);ready=true;changed();if(['home','profile','play','settings','news'].some(k=>paths[k]===location.pathname)&&!game)route()
}).catch(()=>{loadFailed=true;if(!screenEl.querySelector('button'))render('accounts');changed();notice('Không tải được đăng nhập. Kiểm tra mạng và tải lại trang.')})
