const sections={
 settings:['Cài đặt','Settings','gear'],accountInfo:['Thông tin tài khoản','Account info','user'],security:['Bảo mật','Security','lock'],
 privacy:['Quyền riêng tư','Privacy & restrictions','shield'],communication:['Giao tiếp','Communication','chat'],blocked:['Người dùng bị chặn','Blocked users','block'],
 alerts:['Tùy chọn thông báo','Notifications','bell'],device:['Giao diện và thiết bị','Appearance & device','phone'],usage:['Thời gian sử dụng','Screen time','clock'],
 dataCenter:['Dữ liệu tài khoản','Account data','files'],safety:['Trợ giúp và an toàn','Help & safety','help'],tickets:['Lịch sử hỗ trợ','Requests & reports','files'],about:['Về Noxeras','About Noxeras','planet']
}
Object.assign(dockIcons,{
 lock:'M6 10h12q2 0 2 2v8q0 2-2 2H6q-2 0-2-2v-8q0-2 2-2M7 10V7a5 5 0 0 1 10 0v3m-5 5v2',
 shield:'M12 2 21 6v5q0 7-9 11Q3 18 3 11V6ZM8 11l3 3 5-6',
 block:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M5 5l14 14',
 phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M10 18h4',
 clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 6v6l4 2',
 files:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h5',
 help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1M12 17v.1',
 down:'M6 9l6 6 6-6'
})
const localKey=(k,uid=activeUID)=>'nx.'+k+'.'+uid
function userLabel(u){
 const id=u.id||read(localKey('handle',u.uid))||(u.uid.startsWith('nxplayer_')?u.uid.slice(9):'')
 const display=u.display||read(localKey('label',u.uid))||u.name||id
 return '<span class="who"><b>'+esc(display)+'</b>'+(id?'<span class="handleText">@'+esc(id)+'</span>':'')+publisherBadge(u.uid)+'</span>'
}
function rememberProfile(p,uid){
 if(!p?.id||!uid)return
 write(localKey('handle',uid),p.id)
 write(localKey('label',uid),p.display||null)
 if(uid===activeUID)for(const node of document.querySelectorAll('[data-own-name]'))node.innerHTML=userLabel(person(active))
}
const prefLink=k=>line(k,sections[k][2],sections[k][0],sections[k][1])
const group=(label,content)=>'<h2>'+label+'</h2><div class="rows">'+content+'</div>'
const external=(url,key,label,sub='')=>'<a class="nxLine" href="'+url+'">'+glyph(key)+'<span><b>'+label+'</b><em>'+sub+'</em></span>'+icon('right')+'</a>'
function preferencesView(u,bar){
 const [label,en,key]=sections[page]
 const back=({settings:'home',communication:'privacy',blocked:'privacy',tickets:'safety',about:'safety'})[page]||'settings'
 const top=page==='settings'?btn('profile',portrait(u.uid)+'<span data-own-name>'+userLabel(u)+'</span>'+icon('right'),'prefCard'):''
 return bar(label,back)+'<section class="scroll prefs">'+top+
 btn('pref-choose',glyph(key)+'<span>'+en+'</span>'+glyph('down'),'sectionPicker')+
 '<div id="prefBody">'+(page==='settings'?settingsIndex():'<div class="skeleton" role="status">Đang tải</div>')+'</div><p role="status" id="feedback"></p></section>'
}
function settingsIndex(){
 return group('Tài khoản',['accountInfo','security','privacy'].map(prefLink).join(''))+
 group('Trải nghiệm',['communication','alerts','device','usage'].map(prefLink).join(''))+
 group('Hỗ trợ',['blocked','dataCenter','safety','about'].map(prefLink).join(''))+
 group('Phiên đăng nhập',line('switch','group','Chuyển đổi tài khoản','Switch account')+line('exit:'+active,'undo','Đăng xuất','Log out'))
}
function settingToggle(k,label,desc,on){
 return '<button class="nxLine prefToggle" data-pref="'+k+'" role="switch" aria-checked="'+!!on+'"><span><b>'+label+'</b><em>'+desc+'</em></span><i></i></button>'
}
const dayKey=()=>new Date().toLocaleDateString('sv-SE')
function minutesUsed(){return Math.floor(Number(read(localKey('time.'+dayKey()))||0)/60)}
function preferenceContent(p,u){
 const values=p.values||{}
 const sw=(k,label,hint)=>settingToggle(k,label,hint,values[k]!==false)
 const authUser=current(active),privateEmail=authUser.email&&!authUser.email.endsWith('@players.noxeras.invalid')?authUser.email:''
 const info=(label,value)=>'<div class="infoRow"><b>'+label+'</b><span>'+esc(value)+'</span></div>'
 const support=(topic,label,desc)=>external('/support?topic='+topic+'#request','help',label,desc)
 const note=s=>'<p class="prefNote">'+s+'</p>'
 switch(page){
  case 'accountInfo':return group('Hồ sơ',line('edit','pen','Tên hiển thị',p.display||u.name)+info('ID người dùng',p.id)+line('avatar','shirt','Chỉnh sửa nhân vật','Avatar editor'))+
   group('Thông tin cá nhân',info('Email',privateEmail||'Chưa liên kết')+line('pref-gender','user','Giới tính trên thiết bị',read(localKey('gender'))||'Không chia sẻ'))+
   group('Đăng nhập',info('Phương thức',authUser.providerData?.some(x=>x.providerId==='google.com')?'Google':privateEmail?'Email và mật khẩu':'ID và mật khẩu')+prefLink('security'))
  case 'security':return group('Phiên hiện tại',info('Thiết bị',/Android|iPhone/i.test(navigator.userAgent)?'Điện thoại':'Trình duyệt web')+info('Đăng nhập lúc',p.since?new Date(p.since*1000).toLocaleString('vi-VN'):'Chưa rõ')+info('Xác minh đăng nhập','Cloudflare Turnstile'))+
   group('Quản lý truy cập',line('manage','group','Tài khoản trên thiết bị','Manage accounts')+(privateEmail?line('reset','lock','Khôi phục qua email','Reset password'):support('login','Trợ giúp đăng nhập','ID chưa liên kết email'))+line('pref-revoke','undo','Đăng xuất tất cả thiết bị','Sign out everywhere'))+
   note('Đăng xuất tất cả sẽ thu hồi các phiên của tài khoản này, kể cả phiên hiện tại.')
  case 'privacy':return group('Khả năng hiển thị',sw('discover','Cho phép tìm bằng ID','Người lạ có thể tìm bạn bằng ID chính xác.')+sw('showBio','Hiển thị tiểu sử','Cho phép bạn bè xem phần giới thiệu.')+sw('follow','Cho phép theo dõi','Cho phép lượt theo dõi mới từ bạn bè.'))+group('Quyền riêng tư',prefLink('communication')+prefLink('blocked')+prefLink('dataCenter'))
  case 'communication':return group('Bạn bè và liên hệ',sw('invites','Nhận lời mời kết bạn','Friend requests')+sw('messages','Trò chuyện riêng','Cho phép gửi và nhận tin nhắn với bạn bè.')+sw('groups','Tổ đội và cộng đồng','Tạo nhóm và nhận lời mời mới.'))+note('Thay đổi không xóa lịch sử hoặc đưa bạn ra khỏi nhóm đã tham gia.')+group('Quản lý',prefLink('blocked')+line('friends','group','Bạn bè','Friends'))
  case 'blocked':return note('Chặn sẽ hủy kết bạn và theo dõi, ngăn tìm kiếm, mời kết bạn và nhắn tin riêng. Bạn vẫn có thể gặp nhau trong nhóm chung.')+'<div id="blockedRows"></div>'+btn('friends','Quản lý bạn bè','wide')
  case 'alerts':return group('Hiển thị trong Thông báo',sw('alertFriend','Lời mời kết bạn','Friend requests')+sw('alertChat','Tin nhắn riêng','Direct messages')+sw('alertGroup','Nhóm và tổ đội','Group activity')+sw('preview','Xem trước tin nhắn','Hiện nội dung tin trong thông báo và hộp thư.'))+btn('notifications','Xem thông báo','wide')
  case 'device':return group('Trên thiết bị này',settingToggle('motion','Giảm chuyển động','Reduce motion',read(localKey('motion'))==='1')+settingToggle('contrast','Tăng độ tương phản','High contrast',read(localKey('contrast'))==='1')+settingToggle('large','Chữ lớn','Larger text',read(localKey('large'))==='1'))+
   group('Quyền ứng dụng',info('Camera','Không yêu cầu')+info('Micrô','Không yêu cầu')+info('Vị trí','Không yêu cầu'))
  case 'usage':return '<div class="usageHero">'+glyph('clock')+'<strong id="used">'+minutesUsed()+' phút</strong>Hôm nay trên thiết bị này</div>'+group('Nhắc nghỉ', [0,15,30,60,120].map(m=>'<button class="nxLine" data-limit="'+m+'" aria-pressed="'+(Number(read(localKey('limit'))||0)===m)+'"><span>'+ (m?m+' phút':'Không nhắc')+'</span>'+icon('pass')+'</button>').join(''))+note('Chỉ tính khi trang đang hiển thị. Lời nhắc không khóa tài khoản.')
  case 'dataCenter':return group('Thông tin của bạn',external('/quyen-rieng-tu','shield','Chính sách quyền riêng tư','Privacy policy')+support('privacy','Yêu cầu bản sao dữ liệu','Request account data')+support('deactivate','Yêu cầu vô hiệu hóa','Deactivate account')+support('delete','Yêu cầu xóa tài khoản','Delete account'))+note('Mỗi yêu cầu mở biểu mẫu hỗ trợ. Đội ngũ Noxeras cần xác minh chủ tài khoản trước khi thay đổi dữ liệu.')
  case 'safety':return group('Tài khoản',info('Phiên tài khoản','Đã xác thực')+prefLink('security')+prefLink('blocked'))+group('Trung tâm trợ giúp',external('/support','help','Câu hỏi thường gặp','Help center')+support('report','Báo cáo người dùng','Report abuse')+support('appeal','Gửi khiếu nại','Appeals')+support('other','Liên hệ hỗ trợ','Contact support')+prefLink('tickets')+prefLink('about'))
  case 'tickets':{
   let items=[]
   try{items=JSON.parse(read(localKey('tickets'))||'[]')}catch{}
   return note('Các mã yêu cầu đã gửi thành công trên trình duyệt này. Phản hồi được gửi qua email.')+(items.length?group('Yêu cầu đã gửi',items.map(t=>info(esc(t.id),t.label+' · '+new Date(t.at).toLocaleDateString('vi-VN'))).join('')):note('Bạn chưa có yêu cầu nào trên thiết bị này.'))+btn('safety','Trợ giúp và an toàn','wide')
  }
  case 'about':return group('Noxeras',info('Phiên bản','Beta')+external('/dieu-khoan','files','Điều khoản sử dụng','Terms of use')+external('/quyen-rieng-tu','shield','Chính sách quyền riêng tư','Privacy policy')+support('other','Gửi góp ý','Feedback'))
 }
}
function applyDevice(){
 for(const [k,c] of [['motion','calm'],['contrast','contrast'],['large','largeType']])document.body.classList.toggle(c,active>=0&&read(localKey(k))==='1')
}
async function mountPreferences(){
 const box=$('prefBody'),feedback=$('feedback')
 if(!box?.isConnected)return
 const uid=activeUID
 try{
  const p=await messageAPI('preferences')
  if(!box.isConnected||uid!==activeUID)return
  rememberProfile(p,uid)
  if(page==='settings')return
  box.innerHTML=preferenceContent(p,person(active))
  if(page==='blocked'){
   const entries=await messageAPI('blocked')
   if(!box.isConnected)return
   const area=$('blockedRows')
   area.innerHTML=entries.length?'':'<p>Bạn chưa chặn ai.</p>'
   for(const x of entries){
    const row=document.createElement('div')
    row.className='thread'
    row.innerHTML=portrait(x.uid)+userLabel(x)+'<button class="quick">Bỏ chặn</button>'
    const b=row.querySelector('button')
    b.onclick=async()=>{b.disabled=true;try{await messageAPI('unblock',x.uid);row.remove();feedback.textContent='Đã bỏ chặn.'}catch(e){feedback.textContent=e.message;b.disabled=false}}
    area.append(row)
   }
  }
  box.onclick=async e=>{
   const b=e.target.closest('[data-pref],[data-limit]')
   if(!b)return
   if(b.dataset.limit!==undefined){
    write(localKey('limit'),b.dataset.limit);write(localKey('reminded'),null)
    for(const r of box.querySelectorAll('[data-limit]'))r.setAttribute('aria-pressed',String(r===b))
    return
   }
   const k=b.dataset.pref,checked=b.getAttribute('aria-checked')!=='true'
   const controls=[...box.querySelectorAll('[data-pref]')]
   controls.forEach(x=>x.disabled=true)
   try{
    if(['motion','contrast','large'].includes(k)){write(localKey(k),checked?'1':'0');applyDevice()}
    else await messageAPI('preference',k,checked)
    b.setAttribute('aria-checked',String(checked));feedback.textContent='Đã lưu thay đổi.'
   }catch(e){feedback.textContent=e.message}
   finally{controls.forEach(x=>x.disabled=false)}
  }
 }catch(e){if(box.isConnected){if(page!=='settings')box.innerHTML=btn(page,'Thử lại','wide');feedback.textContent=e.message}}
}
function prefAction(key,id){
 switch(key){
  case 'pref-choose':return modal('<h2>Chuyển mục</h2><div class="categoryMenu">'+Object.keys(sections).map(k=>btn(k,glyph(sections[k][2])+esc(sections[k][0])+(page===k?icon('pass'):''))).join('')+'</div>')
  case 'pref-gender':return modal('<h2>Giới tính trên thiết bị</h2>'+['Nữ','Nam','Không chia sẻ'].map((s,i)=>btn('pref-set:'+i,s)).join(''))
  case 'pref-set':write(localKey('gender'),['Nữ','Nam',null][Number(id)]);return render('accountInfo',false)
  case 'pref-revoke':return modal('<h2>Đăng xuất mọi thiết bị?</h2><p>Bạn cần đăng nhập lại trên tất cả thiết bị dùng tài khoản này.</p>'+btn('pref-confirm','Đăng xuất tất cả','primary')+btn('security','Hủy'))
  case 'pref-confirm':return run(async()=>{
   const i=active
   try{await messageAPI('signoutAll');await api.logout(i);active=-1;render('accounts')}
   catch(e){modal('<h2>Chưa thể đăng xuất tất cả</h2><p>'+esc(e.message)+'</p>'+btn('exit:'+i,'Đăng xuất trên thiết bị này'))}
  })
 }
}
function blockPrompt(p){
 modal('<h2>Chặn '+esc(p.display||p.name)+'?</h2><p>Hai người sẽ hủy kết bạn và không thể nhắn tin riêng. Nhóm chung vẫn được giữ.</p><button id="doBlock">Chặn người dùng</button><a href="/support?topic=report#request">Báo cáo người dùng</a>')
 const b=$('doBlock')
 b.onclick=async()=>{
  b.disabled=true
  try{await messageAPI('block',p.uid);if(b.isConnected&&sheet.open){sheet.close();render('blocked')}}
  catch(e){b.textContent=e.message;b.disabled=false}
 }
}
if(typeof window!=='undefined'&&window.setInterval)window.setInterval(()=>{
 if(document.hidden||active<0||!current(active)||!signedPages.includes(page))return
 const key=localKey('time.'+dayKey()),value=Number(read(key)||0)+15
 write(key,String(value))
 if($('used'))$('used').textContent=minutesUsed()+' phút'
 const limit=Number(read(localKey('limit')))
 if(limit>0&&minutesUsed()>=limit&&!sheet.open&&read(localKey('reminded'))!==dayKey()){
  write(localKey('reminded'),dayKey())
  modal('<h2>Đến lúc nghỉ một chút</h2><p>Hôm nay bạn đã dùng Noxeras '+minutesUsed()+' phút trên thiết bị này.</p>'+btn('usage','Điều chỉnh lời nhắc'))
 }
},15000)
