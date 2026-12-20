const sceneId=uid=>[1,2].includes(Number(read('nx.scene.'+uid)))?Number(read('nx.scene.'+uid)):0
function bottomBar(u){
 return '<nav class="dock">'+btn('dock-feed',glyph('home')+'Trang chủ',page==='home'?'selected':'')+btn('chat',glyph('chat')+'Trò chuyện',page==='chat'?'selected':'')+btn('avatar',portrait(u.uid)+'Tôi',['profile','avatar','inventory','edit'].includes(page)?'selected':'')+'</nav>'
}
function sideMenu(){
 const row=(action,icon,text)=>btn(action,glyph(icon)+text,'line')
 modal('<div class="drawer"><h2>Noxeras</h2>'+btn('nx-quick',portrait(person(active).uid)+'<span data-own-name>'+userLabel(person(active))+'</span>'+icon('right'),'account')+row('home','home','Trang chủ')+row('profile','user','Hồ sơ')+row('avatar','shirt','Tùy chỉnh nhân vật')+row('friends','add','Bạn bè')+row('teams','group','Cộng đồng')+row('inventory','bag','Kho đồ')+row('chat','chat','Tin nhắn')+row('search','search','Tìm kiếm')+row('dock-bell','bell','Thông báo')+row('settings','gear','Cài đặt')+row('safety','help','Trợ giúp và an toàn')+'<div class="stack">'+btn('switch','Chuyển đổi tài khoản')+btn('manage','Quản lý tài khoản')+btn('exit:'+active,'Đăng xuất')+'</div></div>')
}
function socialPage(u,tool){
 const head=label=>'<div class="mast">'+tool('menu','Menu')+'<h1>'+label+'</h1>'+tool('search','Tìm kiếm')+(page==='chat'?tool('pen','Tin nhắn mới'):'')+'</div>'
 let content
 if(page==='search'||page==='friends')content=(page==='friends'?head('Bạn bè'):'')+'<div class="finder">'+glyph('search')+'<input type="search" id="lookup" aria-label="Tìm theo ID" placeholder="Nhập ID người dùng">'+btn('home','Hủy bỏ')+'</div><section class="scroll" id="found"><div id="result"></div><div id="friendsList"></div></section>'
 if(page==='chat')content=head('Trò chuyện')+'<div id="inbox" class="scroll"></div>'
 return '<div class="lobby view-'+page+'">'+content+bottomBar(u)+'</div>'
}
let chatTimer
function mountSocial(){
 clearInterval(chatTimer)
 if(page==='home'||page==='friends'||page==='search')loadFriends()
 if(page==='friends'||page==='search'){
  const input=$('lookup'),result=$('result')
  let timer
  input.oninput=()=>{
   clearTimeout(timer)
   const q=input.value.trim().toLowerCase().replace(/^@/,'')
   result.innerHTML=''
   if(!q)return
   if(!/^(?:[a-z][a-z0-9_]{2,18}|g-[0-9a-f]{12})$/.test(q)){
    result.textContent='Nhập đầy đủ ID để tìm bạn.';return
   }
   result.textContent='Đang tìm…'
   const fresh=()=>input.isConnected&&input.value.trim().toLowerCase().replace(/^@/,'')===q
   timer=setTimeout(async()=>{
    if(!fresh())return
    try{const person=await messageAPI('find',q);if(fresh()){result.innerHTML='<h2>Kết quả</h2>';friendRow(result,person)}}
    catch(e){if(fresh())result.textContent=e.message}
   },360)
  }
  if(page==='search')input.focus()
 }
 if(page==='chat')showInbox()
}
async function messageAPI(op,to,text){
 const token=await current(active).getIdToken()
 const response=await fetch('/api/chat',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({op,to,text})})
 const data=await response.json()
 if(!response.ok)throw Error(({private:'Tùy chọn riêng tư không cho phép thao tác này.',reauth:'Hãy đăng nhập lại rồi thực hiện trong vòng 5 phút.',week:'Chỉ được đổi tên hiển thị sau 7 ngày.',display:'Tên cần 2 đến 20 chữ cái, chữ số hoặc khoảng trắng.',room:'Bạn chưa có quyền hoặc nhóm đã đầy.',changed:'Trạng thái đã thay đổi. Hãy tải lại danh sách.',friendsOnly:'Hãy kết bạn trước khi nhắn tin.',self:'Đây là ID của bạn.',limit:'Bạn gửi quá nhanh. Hãy thử lại.',unknown:'Không tìm thấy ID người dùng.',invalid:'Kiểm tra lại người nhận và nội dung.',auth:'Hãy đăng nhập lại.'})[data.code]||'Chưa kết nối được máy chủ trò chuyện.')
 return data.rows
}
function watchChat(element,load){
 clearInterval(chatTimer)
 let pending=false
 async function refresh(){
  if(!element.isConnected||document.hidden||pending)return
  pending=true
  try{await load()}catch{if(element.isConnected)element.querySelector('.status').textContent='Không tải được tin nhắn. Đang thử lại…'}
  finally{pending=false}
 }
 chatTimer=setInterval(refresh,6500);refresh();return refresh
}
function conversation(uid,name,room=false){
 const box=$('inbox')
 box.innerHTML='<div class="conversation">'+btn('chat',icon('back')+esc(name),'peer')+(room?btn('nx-room',glyph('group')+'Thành viên','quick members'):'')+'<div class="log" aria-live="polite"></div><p class="status"></p><div class="type"><input id="draft" maxlength="800" aria-label="Tin nhắn" placeholder="Tin nhắn…"><button id="send">Gửi</button></div></div>'
 const el=box.firstChild,log=el.querySelector('.log'),input=$('draft'),send=$('send'),warn=el.querySelector('.status')
 let last=null
 const refresh=watchChat(el,async()=>{
  const rows=await messageAPI(room?'roomRead':'read',uid)
  if(!el.isConnected)return
  if(warn.textContent.startsWith('Không tải'))warn.textContent=''
  const html=rows.map(m=>'<div class="'+(m.from===activeUID?'out':'in')+'">'+(room?'<b>'+esc(m.name)+'</b>':'')+esc(m.text)+'<time>'+new Date(m.at).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})+'</time></div>').join('')
  if(last!==html){
   last=html
   log.innerHTML=html||'<section class="helloChat">'+(room?glyph('group'):portrait(uid))+'<h2>'+esc(name)+'</h2><p>Đây là nơi bắt đầu cuộc trò chuyện. Hãy giữ riêng thông tin cá nhân và mật khẩu.</p></section>'
   log.scrollTop=log.scrollHeight
  }
 })
 send.onclick=async()=>{
  if(!input.value.trim()||send.disabled)return
  send.disabled=true;input.disabled=true;warn.textContent=''
  try{await messageAPI(room?'roomSend':'send',uid,input.value);input.value='';await refresh()}
  catch(e){warn.textContent=e.message}
  finally{send.disabled=input.disabled=false;if(el.isConnected)input.focus()}
 }
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)send.click()}
 input.focus()
}
function talkTo(p){
 if(sheet.open)sheet.close()
 if(page!=='chat')render('chat')
 conversation(p.uid,p.display||p.name)
}
function friendRow(parent,p,chatOnly=false){
 const row=document.createElement('div')
 row.className='friendRow'
 row.innerHTML=portrait(p.uid)+userLabel(p)
 const control=(label,op)=>{
  const b=document.createElement('button')
  b.textContent=label;b.className='quick'
  b.onclick=async()=>{
   if(op==='block')return blockPrompt(p)
   if(op==='talk')return talkTo(p)
   if(label==='Hủy kết bạn'){
    b.textContent='Xác nhận hủy';label='Xác nhận hủy';return
   }
   row.querySelectorAll('button').forEach(x=>x.disabled=true)
   try{
    await messageAPI(op,p.uid)
    if(row.isConnected&&page==='notifications'){row.remove();if(!$('updates').childElementCount)$('updates').textContent='Chưa có thông báo.';return}
    if(row.isConnected){$('lookup').value='';$('result').textContent=({invite:'Đã gửi lời mời.',accept:'Đã kết bạn.',remove:'Đã cập nhật danh sách.'})[op];loadFriends()}
   }catch(e){if(row.isConnected){row.querySelectorAll('button').forEach(x=>x.disabled=false);row.querySelector('p')?.remove();const err=document.createElement('p');err.textContent=e.message;row.append(err)}}
  }
  row.append(b)
 }
 if(p.state==='new')control('Kết bạn','invite')
 if(p.state==='sent')control('Hủy lời mời','remove')
 if(p.state==='incoming'){control('Đồng ý','accept');control('Từ chối','remove')}
 if(p.state==='friend'){row.querySelector('.avatar').onclick=()=>quickProfile(p);control('Nhắn tin','talk');if(!chatOnly)control('Hủy kết bạn','remove')}
 if(!chatOnly&&['incoming','friend'].includes(p.state))control('Chặn','block')
 parent.append(row)
}
async function loadFriends(){
 const strip=$('buddies'),listBox=$('friendsList'),box=strip||listBox
 if(!box?.isConnected)return
 try{
  const {people,id,display}=await messageAPI('friends')
  if(!box.isConnected)return
  const incoming=people.filter(p=>p.state==='incoming'),friends=people.filter(p=>p.state==='friend')
  rememberProfile({id,display},activeUID)
  if(strip){
   const first=strip.firstElementChild
   if(incoming.length)first.lastElementChild.textContent='Lời mời '+incoming.length
   for(const p of friends){
    const b=document.createElement('button')
    b.className='bubble';b.innerHTML=portrait(p.uid)+'<span>'+esc(p.display||p.name)+'</span>'
    b.onclick=()=>quickProfile(p);strip.append(b)
   }
   return
  }
  listBox.innerHTML='<label>ID của bạn<input readonly value="'+esc(id)+'"></label>'
  listBox.querySelector('input').onclick=e=>e.target.select()
  for(const [title,rows] of [['Lời mời kết bạn',incoming],['Bạn bè',friends],['Đã gửi',people.filter(p=>p.state==='sent')]]){
   if(!rows.length&&title!=='Bạn bè')continue
   listBox.insertAdjacentHTML('beforeend','<h2>'+title+' '+rows.length+'</h2>')
   rows.forEach(p=>friendRow(listBox,p))
  }
  if(page==='search')listBox.insertAdjacentHTML('beforeend','<h2>Truy cập nhanh</h2>'+btn('avatar','Nhân vật','quick')+btn('chat','Trò chuyện','quick')+btn('settings','Cài đặt','quick'))
 }catch(e){if(listBox)listBox.textContent=e.message}
}
