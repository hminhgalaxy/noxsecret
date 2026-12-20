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
 sheet.querySelector('article').innerHTML=html
 if(!sheet.open)sheet.showModal()
}
const policies={
 terms:'<h2>Điều khoản Noxeras Beta</h2><p>Đây là sân thử nghiệm chơi đơn miễn phí. Nội dung và tiến độ có thể thay đổi khi cập nhật.</p><h3>Tài khoản</h3><p>Dùng địa chỉ email mà bạn kiểm soát. Không chia sẻ mật khẩu, mạo danh hoặc truy cập tài khoản của người khác. Nếu chưa đủ 18 tuổi, hãy xin phép cha mẹ hoặc người giám hộ trước khi tham gia.</p><h3>Khi chơi</h3><p>Không lợi dụng lỗi để gây gián đoạn dịch vụ. Bạn có thể ngừng chơi, đăng xuất và gỡ tài khoản khỏi thiết bị bất cứ lúc nào.</p>',
 privacy:'<h2>Quyền riêng tư</h2><p>Noxeras dùng chung hệ thống xác thực với shop Noxeras. Email, tên hiển thị và thông tin đăng nhập do Firebase Authentication xử lý. Nếu bạn chọn Google, Google cung cấp hồ sơ cơ bản và email.</p><p>Ngày sinh chỉ được dùng trên thiết bị để kiểm tra độ tuổi. Tùy chọn giới tính chỉ lưu trên trình duyệt này. Sân tập không cần dữ liệu đơn hàng hay số dư.</p><h3>Thiết bị dùng chung</h3><p>Trình duyệt ghi nhớ tối đa ba phiên. Người dùng cùng thiết bị có thể chuyển vào phiên đang mở. Hãy đăng xuất sau khi chơi. Gỡ khỏi thiết bị sẽ xóa thông tin ghi nhớ tại đây, tài khoản máy chủ vẫn còn.</p>'
}
function btn(action,label,cls=''){return '<button type="button" class="'+cls+'" data-go="'+action+'">'+label+'</button>'}
const title=(heading,back='accounts')=>'<div class="title">'+btn(back,'‹','back')+'<h1>'+heading+'</h1></div>'
const legal='<p>Khi tiếp tục, bạn đồng ý với <a href="#terms" data-go="terms">Điều khoản</a> và đã đọc <a href="#privacy" data-go="privacy">Quyền riêng tư</a>.</p>'
const email='<label>Email<input type="email" name="email" required maxlength="254" placeholder="ban@example.com" autocomplete="email"></label>'
function account(i,manage=false){
 const u=person(i)
 return btn((manage?'manage:':'pick:')+i,'<span class="avatar">'+esc(Array.from(u.name)[0]||'N')+'</span><div>'+esc(u.name)+'<p>'+(!ready?'Đang kiểm tra…':current(i)?(i===active?'Đang dùng':'Đã đăng nhập'):'Đã đăng xuất')+'</p></div><span>'+(manage?'•••':'›')+'</span>','account')
}
function accounts(manage=false){
 const ids=list()
 const hero='<div class="hero"><img src="/orbit.svg" alt=""><h1>NOXERAS</h1><small>BETA</small></div>'
 const options=free()!==undefined?btn('login',ids.length?'Đăng nhập tài khoản khác':'Đăng nhập','primary')+btn('register','Tạo tài khoản'):'<p>Đã lưu 3 tài khoản. Gỡ một tài khoản để thêm tài khoản mới.</p>'
 return (ids.length?'':hero)+'<div class="stack">'+(ids.length?'<div class="between"><h2>'+(manage?'Quản lý tài khoản':'Tất cả tài khoản')+'</h2>'+btn(manage?'accounts':'manage',manage?'Xong':'Quản lý','text')+'</div>'+ids.map(i=>account(i,manage)).join(''):'')+(!manage?options:'<p>Gỡ khỏi thiết bị không xóa tài khoản Noxeras.</p>')+(loadFailed?btn('reload','Thử kết nối lại'):'')+'</div>'
}
function authForm(mode){
 const reg=mode==='register',reset=mode==='reset'
 const today=new Date().toLocaleDateString('sv-SE')
 const fields=reg?'<label>Ngày sinh<input type="date" name="birthday" required min="1900-01-01" max="'+today+'"></label><label>Tên người dùng<input name="name" required pattern="[a-zA-Z0-9_]{3,20}" maxlength="20" title="3–20 chữ cái không dấu, số hoặc dấu gạch dưới" placeholder="Không dùng tên thật" autocomplete="nickname"></label><label>Giới tính (tùy chọn)<select name="gender"><option value="">Không chia sẻ</option><option>Nữ</option><option>Nam</option><option>Khác</option></select></label>':''
 return title(reg?'Tạo tài khoản':reset?'Đặt lại mật khẩu':'Đăng nhập',reset?'login':'accounts')+'<form>'+fields+email+(reset?'<p>Nhập email đã dùng cho tài khoản Noxeras để nhận liên kết đặt lại mật khẩu.</p>':'<label>Mật khẩu<input type="password" name="password" required minlength="'+(reg?8:1)+'" autocomplete="'+(reg?'new':'current')+'-password" placeholder="'+(reg?'Ít nhất 8 ký tự':'Nhập mật khẩu')+'"></label>')+(reg?'<label class="agree"><input type="checkbox" required><span>Tôi đồng ý với <a data-go="terms" href="#terms">Điều khoản</a> và đã đọc <a data-go="privacy" href="#privacy">Quyền riêng tư</a>. Nếu dưới 18 tuổi, tôi đã được người giám hộ cho phép.</span></label>':'')+'<button class="primary" type="submit">'+(reset?'Gửi liên kết':reg?'Tạo tài khoản':'Đăng nhập')+'</button>'+(reg||reset?'':btn('reset','Quên mật khẩu?','text')+'<div class="or">HOẶC</div>'+btn('options','Các tùy chọn đăng nhập khác')+btn('register','Tạo tài khoản','text'))+'</form>'
}
function home(profile){
 const u=person(active)
 const body=profile?'<h1>Hồ sơ</h1>'+account(active)+'<p>'+esc(current(active).email)+'</p>'+btn('switch','Chuyển đổi tài khoản')+btn('settings','Cài đặt')+btn('exit:'+active,'Đăng xuất','text'):'<div class="between"><h2>Chào, '+esc(u.name)+'</h2>'+btn('switch','⇄','icon')+'</div><div class="cover"><img src="/orbit.svg" alt=""><div class="between"><h1>Sân tập 3D</h1><small>BETA</small></div><p>Chơi đơn · Di chuyển tự do</p></div>'+btn('play','▶　Vào chơi','primary')+btn('help','Cách chơi','text')
 return '<div class="stack">'+body+'<div class="tabs">'+btn('home','Trang chủ',profile?'':'current')+btn('news','Thông báo')+btn('profile','Tôi',profile?'current':'')+'</div></div>'
}
function render(next){
 if(next)page=next
 if(['home','profile'].includes(page)&&!current(active))page='accounts'
 document.body.classList.toggle('start',page==='accounts'&&!list().length)
 screenEl.innerHTML=['home','profile'].includes(page)?home(page==='profile'):['login','register','reset'].includes(page)?authForm(page):accounts(page==='manage')
 if(next)scrollTo(0,0)
}
function changed(){
 if(busy)return
 if(active>=0&&(!current(active)||current(active).uid!==activeUID)){stop();sheet.close();active=-1;render('accounts')}
 else if(['accounts','manage','home','profile'].includes(page))render()
}
function stop(){
 if(game){game.remove();game=null;document.querySelector('main').hidden=false}
}
function play(){
 if(!current(active))return render('accounts')
 game=document.createElement('iframe');game.src='/game.html';game.title='Sân tập 3D'
 history.pushState({play:true},'','#play')
 document.querySelector('main').hidden=true;document.body.append(game);game.focus()
}
addEventListener('popstate',()=>{stop();if(sheet.open)sheet.close()})
addEventListener('message',e=>{if(game&&e.origin===location.origin&&e.source===game.contentWindow&&e.data==='leave')history.back()})
function problem(e){
 const messages={'auth/invalid-credential':'Email hoặc mật khẩu chưa đúng.','auth/wrong-password':'Email hoặc mật khẩu chưa đúng.','auth/user-not-found':'Email hoặc mật khẩu chưa đúng.','auth/email-already-in-use':'Email đã có tài khoản. Hãy đăng nhập hoặc đặt lại mật khẩu.','auth/too-many-requests':'Bạn đã thử nhiều lần. Vui lòng thử lại sau.','auth/popup-blocked':'Hãy cho phép cửa sổ bật lên rồi thử lại.','auth/popup-closed-by-user':'Bạn đã đóng cửa sổ Google.','auth/network-request-failed':'Không thể kết nối. Kiểm tra mạng rồi thử lại.','auth/unauthorized-domain':'Tên miền chưa được phép đăng nhập Google.','auth/user-disabled':'Tài khoản đã bị vô hiệu hóa.','auth/weak-password':'Hãy chọn mật khẩu mạnh hơn.'}
 notice(messages[e.code]||'Chưa thể hoàn tất. Vui lòng thử lại.')
}
async function run(fn){
 if(busy)return
 if(!ready)return notice(loadFailed?'Không tải được đăng nhập. Hãy tải lại trang.':'Đang kết nối, vui lòng thử lại sau giây lát.')
 busy=true
 const buttons=[...document.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true)
 try{await fn()}catch(e){problem(e)}finally{busy=false;buttons.forEach(b=>b.disabled=false)}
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
 target=-1;render('home')
}
screenEl.onsubmit=e=>{
 e.preventDefault()
 const data=Object.fromEntries(new FormData(e.target))
 if(page==='register'){
  const today=new Date(),birthday=new Date(data.birthday+'T00:00:00')
  if(!Number.isFinite(+birthday)||birthday>today)return notice('Hãy kiểm tra ngày sinh.')

  
  delete data.birthday
 }
 run(()=>sign(page,data))
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-go]');if(!b)return
 e.preventDefault();if(busy)return
 const [action,id]=b.dataset.go.split(':'),i=Number(id)
 if(sheet.open)sheet.close()
 if(policies[action])return modal(policies[action])
 switch(action){
 case 'reload':return location.reload()
 case 'accounts':target=-1;active=-1;return render('accounts')
 case 'pick':
  if(!ready)return notice(loadFailed?'Hãy thử kết nối lại.':'Đang kiểm tra phiên đăng nhập.')
  if(current(i)){active=i;activeUID=current(active).uid;target=-1;return render('home')}
  target=i;return render('login')
 case 'manage':
  if(!id)return render('manage')
  return modal('<h2>'+esc(person(i).name)+'</h2>'+(current(i)?btn('exit:'+i,'Đăng xuất'):'')+btn('remove:'+i,'Gỡ khỏi thiết bị'))
 case 'exit':case 'remove':
  return run(async()=>{
   const item=person(i)
   if(current(i))await api.logout(i)
   if(action==='remove'){write(key(i),null);write('nx.gender.'+item.uid,null)}
   if(active===i)active=-1
   render('accounts')
  })
 case 'switch':return modal('<h2>Chuyển đổi tài khoản</h2>'+list().map(i=>account(i)).join('')+(free()!==undefined?btn('login','Thêm tài khoản'):'')+btn('manage','Quản lý tài khoản','text'))
 case 'options':return modal('<h2>Đăng nhập khác</h2>'+btn('google','<span style="color:#82aeff;font-size:19px">G</span>　Tiếp tục với Google')+legal)
 case 'google':return run(()=>sign('google'))
 case 'settings':return modal('<h2>Cài đặt</h2><p>Giới tính trên thiết bị · '+esc(read('nx.gender.'+current(active).uid)||'Không chia sẻ')+'</p>'+btn('reset','Đặt lại mật khẩu')+btn('manage','Quản lý tài khoản')+btn('privacy','Quyền riêng tư'))
 case 'news':return modal('<h2>Thông báo</h2><h3>Sân tập đã mở</h3><p>Bản beta hỗ trợ giữ nút nhảy để nhảy liên tục. Menu trong sân nằm ở cạnh dưới màn hình.</p>'+btn('play','Vào chơi','primary'))
 case 'help':return modal('<h2>Cách chơi</h2><p>Kéo bên trái để đi, kéo xa để chạy. Vuốt bên phải để xoay camera. Chụm hai ngón để thu phóng.</p><p>Giữ ↑ để nhảy liên tục. Nhấn ••• ở cạnh dưới để nhảy múa, bật âm thanh hoặc rời sân.</p><p>Máy tính dùng WASD, Space và E.</p>')
 case 'play':return play()
 default:render(action)
 }
})
render('accounts')
import('./auth.js').then(async mod=>{
 api=mod;await api.connect(changed);ready=true;changed()
}).catch(()=>{loadFailed=true;changed();notice('Không tải được đăng nhập. Kiểm tra mạng và tải lại trang.')})
