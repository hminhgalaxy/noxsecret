Object.assign(dockIcons,{
 group:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a7 5 0 0 1 14 0v2M17 5a3 3 0 0 1 0 6M18 14q4 1 4 6',
 planet:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M4 10Q-5 19 8 16T23 7Q23 5 19 6',
 medal:'M18 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0M8 14l-2 8 6-3 6 3-2-8',
 star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
 undo:'M9 4l-6 6 6 6M3 10h11q7 0 7 6t-6 5'
})
function line(route,key,label,sub=''){
 return btn(route,glyph(key)+'<span><b>'+label+'</b>'+(sub?'<em>'+esc(sub)+'</em>':'')+'</span>'+icon('right'),'nxLine')
}
const heroModel=(u,tools='',pose=0)=>'<div class="showcase scene'+sceneId(u.uid)+'"><div id="studio" data-look="'+appearance(u.uid)+'" data-pose="'+pose+'">'+silhouette(u.uid)+'</div>'+tools+'</div>'
const frameClass=uid=>'trim'+(Number(read('nx.frame.'+uid))||0)
function hubPage(u,tool){
 const bar=(name,to='home')=>'<div class="mast">'+btn(to,icon('back')+'<span class="sr">Quay lại</span>','tool')+'<h1>'+name+'</h1>'+tool('menu','Menu')+'</div>'
 const wrap=html=>'<div class="lobby view-'+page+'">'+html+bottomBar(u)+'</div>'
 if(page==='avatar')return wrap(wardrobe(u,tool))
 if(page==='profile')return wrap(bar('Hồ sơ')+'<div class="scroll profileBody">'+heroModel(u,btn('nx-flat','2D','viewMode'),1)+'<div class="nameplate '+frameClass(u.uid)+'">'+portrait(u.uid)+'<div id="publicName">'+esc(u.name)+'</div></div><div id="stats"></div><p id="bioLine"></p><div class="pair">'+btn('edit','Chỉnh sửa hồ sơ')+btn('avatar','Chỉnh sửa avatar')+'</div><h2>Hiện đang mặc</h2>'+worn(u)+'<h2>Bạn bè</h2><div class="people" id="buddies">'+btn('friends',glyph('add')+'<span>Thêm bạn</span>','bubble')+'</div><h2>Cộng đồng</h2><div id="myTeams"></div><h2>Huy hiệu</h2><div id="medals"></div></div>')
 if(page==='edit')return wrap(bar('Chỉnh sửa hồ sơ','profile')+'<div class="scroll"><div class="editPic '+frameClass(u.uid)+'">'+portrait(u.uid)+'</div><div id="fields" class="rows"><p>Đang tải hồ sơ</p></div></div>')
 if(page==='settings')return wrap(bar('Cài đặt')+'<div class="scroll"><h2>Tài khoản</h2><div class="rows">'+line('edit','user','Thông tin tài khoản',u.name)+line('manage','group','Quản lý tài khoản')+line('nx-security','gear','Bảo mật')+line('nx-privacy','planet','Quyền riêng tư')+'</div><h2>Ứng dụng</h2><div class="rows">'+line('notifications','bell','Thông báo')+line('nx-motion','star','Giảm chuyển động',read('nx.motion.'+u.uid)==='1'?'Đang bật':'Theo thiết bị')+line('switch','user','Chuyển đổi tài khoản')+line('exit:'+active,'undo','Đăng xuất')+'</div></div>')
 if(page==='notifications')return wrap(bar('Thông báo')+'<div class="scroll" id="updates">Đang tải</div>')
 if(page==='teams')return wrap(bar('Cộng đồng','chat')+finder('Tìm cộng đồng của tôi')+'<div class="scroll">'+btn('createTeam','Tạo cộng đồng','wide')+'<h2>Cộng đồng của tôi</h2><div id="teamRows">Đang tải</div></div>')
 const team=page==='createTeam'
 return wrap(bar(team?'Tạo cộng đồng':page==='party'?'Tổ đội':'Cuộc trò chuyện mới',team?'teams':'chat')+'<div id="choices"></div>'+finder('Tìm kiếm bạn bè')+'<div class="scroll"><input id="spaceName" maxlength="42" placeholder="'+(team?'Tên cộng đồng':'Tên nhóm (tùy chọn)')+'"><h2>Bạn bè</h2><div id="picks">Đang tải</div></div><p id="creationError"></p><button id="createSpace" disabled>'+ (page==='party'?'Bắt đầu':'Tạo')+'</button>')
}
let profileData
function mountHub(){
 const root=screenEl.querySelector('.lobby')
 if(!root?.isConnected)return
 if(page!=='chat')activeRoom=null
 document.body.classList.toggle('calm',read('nx.motion.'+activeUID)==='1')
 if(page==='avatar')setupWardrobe()
 if(page==='profile'||page==='edit')fillProfile(root)
 if(page==='teams')teamList()
 if(['compose','createTeam','party'].includes(page))composeRoom()
 if(page==='notifications')updates()
}
function nameBlock(p,uid){return '<b>'+esc(p.display||p.id)+publisherBadge(uid)+'</b><p>@'+esc(p.id)+'</p>'}
function stats(p){return '<div class="statRow">'+btn('friends',p.count+' bạn bè')+btn('nx-list:fans',p.followers+' theo dõi')+btn('nx-list:watch','Đang theo dõi '+p.following)+'</div>'}
async function fillProfile(root){
 try{
  const p=await messageAPI('profile')
  if(!root.isConnected)return
  profileData=p
  if(page==='edit'){
   $('fields').innerHTML=line('nx-change:display','user','Tên hiển thị',p.display||p.id)+line('nx-id','add','ID người dùng',p.id)+line('nx-change:bio','pen','Tiểu sử',p.bio||'Chưa có tiểu sử')+line('avatar','shirt','Chỉnh sửa avatar')+line('nx-frame','star','Khung hồ sơ')
   return
  }
  $('publicName').innerHTML=nameBlock(p,activeUID);$('stats').innerHTML=stats(p);$('bioLine').textContent=p.bio||'Chưa có tiểu sử'
  $('medals').innerHTML=['Thành viên',p.count&&'Kết nối',p.bio&&'Kể chuyện',activeUID==='nxplayer_noxeras'&&'Nhà phát hành'].filter(Boolean).map(x=>'<span>'+glyph('medal')+x+'</span>').join('')
  loadFriends()
  const rooms=await messageAPI('rooms')
  if(root.isConnected)roomList($('myTeams'),rooms.filter(x=>x.kind==='community'))
 }catch(e){if(root.isConnected)($('fields')||$('bioLine')).textContent=e.message}
}
async function quickProfile(friend){
 const u=friend||person(active)
 modal('<div class="peek"><h2>Hồ sơ</h2>'+heroModel(u,'',1).replace('id="studio"','id="previewModel"')+'<div class="editPic '+frameClass(u.uid)+'">'+portrait(u.uid)+'</div><div id="peekName">'+esc(u.name)+'</div><div id="peekInfo"></div><div class="pair">'+(friend?'<button id="writeFriend">Nhắn tin</button><button id="followFriend" disabled>Theo dõi</button>':btn('avatar','Chỉnh sửa avatar')+btn('edit','Chỉnh sửa hồ sơ'))+'</div>'+(friend?'':worn(u)+btn('profile','Xem hồ sơ đầy đủ','wide'))+'</div>')
 const box=$('peekInfo')
 if(friend)$('writeFriend').onclick=()=>{sheet.close();talkTo(friend)}
 try{
  const p=await messageAPI('profile',u.uid)
  if(!box.isConnected||!sheet.open)return
  $('peekName').innerHTML=nameBlock(p,u.uid)
  box.innerHTML=(friend?'<p>'+p.count+' bạn bè · '+p.followers+' người theo dõi</p>':stats(p))+'<p>'+esc(p.bio)+'</p>'
  if(friend){
   const b=$('followFriend');b.disabled=false;b.textContent=p.watched?'Bỏ theo dõi':'Theo dõi'
   b.onclick=async()=>{b.disabled=true;try{await messageAPI(p.watched?'unfollow':'follow',u.uid);if(box.isConnected&&sheet.open)quickProfile(friend)}catch(e){box.textContent=e.message;b.disabled=false}}
  }
 }catch(e){box.textContent=e.message}
}
function changeProfile(key){
 const bio=key==='bio',limit=bio?160:20
 modal('<h2>'+(bio?'Chỉnh sửa tiểu sử':'Thay đổi tên hiển thị')+'</h2>'+(bio?'':'<p>Bạn có thể đổi tên hiển thị 7 ngày một lần.</p>')+'<textarea id="profileInput" rows="'+(bio?4:1)+'" maxlength="'+limit+'"></textarea><p id="counter"></p><button id="saveProfile" class="primary">Lưu</button>')
 const field=$('profileInput'),counter=$('counter'),save=$('saveProfile')
 field.value=profileData[key]||''
 field.oninput=()=>counter.textContent=field.value.length+'/'+limit
 field.oninput();field.focus()
 save.onclick=async()=>{
  save.disabled=true
  try{await messageAPI('edit',key,field.value);if(field.isConnected&&sheet.open){sheet.close();render('edit',false)}}
  catch(e){counter.textContent=e.message;save.disabled=false}
 }
}
async function updates(){
 const box=$('updates')
 try{
  const [{people},messages,rooms]=await Promise.all(['friends','list','rooms'].map(k=>messageAPI(k)))
  if(!box.isConnected)return
  box.innerHTML=''
  people.filter(p=>p.state==='incoming').forEach(p=>friendRow(box,p))
  for(const item of [...messages.filter(m=>m.from!==activeUID),...rooms].sort((a,b)=>b.at-a.at)){
   const b=document.createElement('button');b.className='thread'
   b.innerHTML=(item.kind?roomIcon(item):portrait(item.uid))+'<span><b>'+esc(item.title||item.name)+'</b><em>'+esc(item.kind?'Bạn đang tham gia '+roomTitle[item.kind].toLowerCase():item.text)+'</em></span>'
   b.onclick=()=>item.kind?openRoom(item):talkTo(item);box.append(b)
  }
  if(!box.childElementCount)box.textContent='Chưa có thông báo.'
 }catch(e){box.textContent=e.message}
}
async function hubAction(action,id){
 switch(action){
  case 'nx-quick':return quickProfile()
  case 'nx-flat':{
   const s=$('studio'),flat=s.classList.toggle('flat');window.dispatchEvent(new Event('resize'))
   screenEl.querySelector('.viewMode').textContent=flat?'3D':'2D';return
  }
  case 'nx-change':return changeProfile(id)
  case 'nx-id':return modal('<h2>ID người dùng</h2><input readonly value="'+esc(profileData.id)+'"><p>ID dùng để đăng nhập và tìm bạn. Thay đổi tên hiển thị sẽ giữ nguyên ID.</p>')
  case 'nx-frame':return modal('<h2>Khung hồ sơ</h2>'+['Mặc định','Tinh vân','Mặt trời','Cực quang'].map((s,i)=>btn('nx-trim:'+i,'<span class="trim'+i+'">'+portrait(activeUID)+'</span>'+s,'framePick')).join(''))
  case 'nx-trim':write('nx.frame.'+activeUID,id);return render('edit',false)
  case 'nx-security':return modal('<h2>Bảo mật</h2><p>Đăng nhập mới cần xác minh. Tài khoản chỉ có ID chưa hỗ trợ đặt lại mật khẩu qua email.</p>'+btn('reset','Khôi phục bằng email')+btn('manage','Quản lý phiên trên thiết bị'))
  case 'nx-privacy':return modal('<h2>Quyền riêng tư</h2><p>Bạn bè xem được tên hiển thị và tiểu sử của bạn. Chỉ thành viên nhóm mới xem được nội dung nhóm.</p>'+btn('friends','Quản lý bạn bè')+'<a href="/quyen-rieng-tu">Chính sách quyền riêng tư</a>')
  case 'nx-motion':{
   const k='nx.motion.'+activeUID;write(k,read(k)==='1'?'0':'1');return render('settings',false)
  }
  case 'nx-room':return roomDetails()
  case 'nx-leave':return modal('<h2>Rời nhóm?</h2>'+btn('nx-confirm','Rời nhóm')+btn('nx-room','Hủy'))
  case 'nx-confirm':{
   const r=activeRoom
   try{await messageAPI('leave',r.id);if(activeRoom===r&&page==='chat')render('chat',false)}catch(e){modal('<h2>Không thể rời nhóm</h2><p>'+esc(e.message)+'</p>')}return
  }
  case 'nx-list':{
   modal('<h2>'+(id==='fans'?'Người theo dõi':'Đang theo dõi')+'</h2><div id="followList"></div>')
   const box=$('followList')
   try{const rows=await messageAPI(id);if(box.isConnected){box.textContent=rows.length?'':'Danh sách trống';for(const p of rows)friendRow(box,{...p,state:'friend'},true)}}catch(e){box.textContent=e.message}return
  }
 }
}

// Drag the drawer or the top of the profile sheet without intercepting the 3D viewer.
;(()=>{
 const panel=document.getElementById('sheet')
 let gesture
 panel.addEventListener('pointerdown',e=>{
  if(e.target.closest('input,button,a,textarea,canvas'))return
  const vertical=!!e.target.closest('.peek')
  if(!vertical&&!e.target.closest('.drawer'))return
  if(vertical&&(panel.scrollTop>0||e.clientY>panel.getBoundingClientRect().top+75))return
  gesture={vertical,start:vertical?e.clientY:e.clientX,id:e.pointerId,delta:0}
  panel.setPointerCapture(e.pointerId)
 })
 panel.addEventListener('pointermove',e=>{
  if(gesture?.id!==e.pointerId)return
  const g=gesture
  g.delta=Math.max(0,g.vertical?e.clientY-g.start:g.start-e.clientX)
  panel.style.translate=g.vertical?'0 '+g.delta+'px':-g.delta+'px 0'
 })
 function end(e){
  if(gesture?.id!==e.pointerId)return
  if(gesture.delta>64&&e.type==='pointerup')panel.close()
  panel.style.translate='';gesture=null
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(type,end)
 panel.addEventListener('click',e=>{
  if(e.target!==panel)return
  const r=panel.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()
 })
})()
