const sceneId=uid=>[1,2].includes(Number(read('nx.scene.'+uid)))?Number(read('nx.scene.'+uid)):0
function bottomBar(u){
 return '<nav class="dock">'+btn('dock-feed',glyph('home')+'Trang chủ',page==='home'?'selected':'')+btn('chat',glyph('chat')+'Trò chuyện',page==='chat'?'selected':'')+btn('avatar',portrait(u.uid)+'Tôi',page==='avatar'?'selected':'')+'</nav>'
}
function sideMenu(){
 const row=(action,icon,text)=>btn(action,glyph(icon)+text,'line')
 modal('<div class="drawer"><h2>Noxeras</h2>'+account(active)+row('home','home','Trang chủ')+row('profile','user','Hồ sơ')+row('avatar','shirt','Tùy chỉnh nhân vật')+row('friends','add','Bạn bè')+row('chat','chat','Tin nhắn')+row('search','search','Tìm kiếm')+row('dock-bell','bell','Thông báo')+row('settings','gear','Cài đặt')+'<div class="stack">'+btn('switch','Chuyển đổi tài khoản')+btn('manage','Quản lý tài khoản')+btn('exit:'+active,'Đăng xuất')+'</div></div>')
}
function dress(kind,n){
 if(page!=='avatar'||!Number.isInteger(n)||n<0||n>(kind==='scene'?2:5))return
 write('nx.'+kind+'.'+activeUID,String(n));render('avatar',false)
}
function socialPage(u,tool){
 const head=label=>'<div class="mast">'+tool('menu','Menu')+'<h1>'+label+'</h1>'+tool('search','Tìm kiếm')+(page==='chat'?tool('pen','Tin nhắn mới'):'')+'</div>'
 let content
 if(page==='search'||page==='friends')content=(page==='friends'?head('Bạn bè'):'')+'<div class="finder">'+glyph('search')+'<input type="search" id="lookup" aria-label="Tìm theo ID" placeholder="Nhập ID người dùng">'+btn('home','Hủy bỏ')+'</div><section class="scroll" id="found"><div id="result"></div><div id="friendsList"></div></section>'
 if(page==='chat')content=head('Trò chuyện')+'<div id="inbox" class="scroll"></div>'
 if(page==='avatar'){
  const color=Number(read('nx.shirt.'+u.uid))||0
  content=head('Tùy chỉnh')+`<div class="showcase scene${sceneId(u.uid)}"><div id="studio" data-look="${appearance(u.uid)}">${silhouette(u.uid)}</div>${tool('expand','Toàn màn hình')}</div>
  <div class="closet"><h2>Màu áo</h2><div class="colors">${['#ff7216','#8944ef','#1687e6','#11afa2','#ef496f','#272337'].map((c,i)=>btn('shirt:'+i,'<span aria-hidden="true" style="color:'+c+'">'+glyph('shirt')+'</span><span class="sr">'+['Cam','Tím','Xanh','Ngọc','Hồng','Đen'][i]+'</span>',i===color?'chosen':'')).join('')}</div>
  <h2>Hình nền</h2><div class="scenes">${['Tinh vân','Băng lam','Hoàng hôn'].map((v,i)=>btn('scene:'+i,v,'scene'+i+(i===sceneId(u.uid)?' chosen':''))).join('')}</div></div>`
 }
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
 if(!response.ok)throw Error(({changed:'Trạng thái đã thay đổi. Hãy tải lại danh sách.',friendsOnly:'Hãy kết bạn trước khi nhắn tin.',self:'Đây là ID của bạn.',limit:'Bạn gửi quá nhanh. Hãy thử lại.',unknown:'Không tìm thấy ID người dùng.',invalid:'Kiểm tra lại người nhận và nội dung.',auth:'Hãy đăng nhập lại.'})[data.code]||'Chưa kết nối được máy chủ trò chuyện.')
 return data.rows
}
async function newChat(){
 const box=$('inbox')
 if(!box)return
 clearInterval(chatTimer)
 box.innerHTML='<h2>Tin nhắn mới</h2>'+btn('friends','Thêm bạn','quick')+btn('chat','Hủy','quick')+'<div id="targets"></div>'
 const targets=$('targets')
 try{
  const {people}=await messageAPI('friends')
  if(!targets.isConnected)return
  for(const p of people.filter(x=>x.state==='friend'))friendRow(targets,p,true)
  if(!targets.childElementCount)targets.textContent='Kết bạn để bắt đầu trò chuyện.'
 }catch(e){targets.textContent=e.message}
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
function showInbox(){
 const box=$('inbox')
 box.innerHTML=btn('dock-pen',glyph('pen')+'Bắt đầu trò chuyện','compose')+'<h2>Gần đây</h2><div id="threads"><p class="status">Đang tải…</p><div></div></div>'
 const el=$('threads')
 let prev
 watchChat(el,async()=>{
  const rows=await messageAPI('list')
  if(!el.isConnected)return
  el.firstChild.textContent=rows.length?'':'Chưa có cuộc trò chuyện.'
  if(prev===JSON.stringify(rows))return
  prev=JSON.stringify(rows)
  el.lastChild.innerHTML=rows.map(r=>'<button class="thread">'+portrait(r.uid)+'<span><b>'+esc(r.name)+publisherBadge(r.uid)+'</b><em>'+esc(r.text)+'</em></span><time>'+new Date(r.at).toLocaleDateString('vi-VN',{day:'numeric',month:'numeric'})+'</time></button>').join('')
  el.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>conversation(rows[i].uid,rows[i].name))
 })
}
function conversation(uid,name){
 const box=$('inbox')
 box.innerHTML='<div class="conversation">'+btn('chat',icon('back')+esc(name),'peer')+'<div class="log" aria-live="polite"></div><p class="status"></p><div class="type"><input id="draft" maxlength="800" aria-label="Tin nhắn" placeholder="Tin nhắn…"><button id="send">Gửi</button></div></div>'
 const el=box.firstChild,log=el.querySelector('.log'),input=$('draft'),send=$('send'),warn=el.querySelector('.status')
 let last=''
 const refresh=watchChat(el,async()=>{
  const rows=await messageAPI('read',uid)
  if(!el.isConnected)return
  if(warn.textContent.startsWith('Không tải'))warn.textContent=''
  const html=rows.map(m=>'<div class="'+(m.from===activeUID?'out':'in')+'">'+esc(m.text)+'<time>'+new Date(m.at).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})+'</time></div>').join('')
  if(last!==html){log.innerHTML=last=html;log.scrollTop=log.scrollHeight}
 })
 send.onclick=async()=>{
  if(!input.value.trim()||send.disabled)return
  send.disabled=true;input.disabled=true;warn.textContent=''
  try{await messageAPI('send',uid,input.value);input.value='';await refresh()}
  catch(e){warn.textContent=e.message}
  finally{send.disabled=input.disabled=false;if(el.isConnected)input.focus()}
 }
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)send.click()}
 input.focus()
}
function talkTo(p){
 if(page!=='chat')render('chat')
 conversation(p.uid,p.name)
}
function friendRow(parent,p,chatOnly=false){
 const row=document.createElement('div')
 row.className='friendRow'
 row.innerHTML=portrait(p.uid)+'<b>'+esc(p.name)+publisherBadge(p.uid)+'</b>'
 const control=(label,op)=>{
  const b=document.createElement('button')
  b.textContent=label;b.className='quick'
  b.onclick=async()=>{
   if(op==='talk')return talkTo(p)
   if(label==='Hủy kết bạn'){
    b.textContent='Xác nhận hủy';label='Xác nhận hủy';return
   }
   row.querySelectorAll('button').forEach(x=>x.disabled=true)
   try{
    await messageAPI(op,p.uid)
    if(row.isConnected){$('lookup').value='';$('result').textContent=({invite:'Đã gửi lời mời.',accept:'Đã kết bạn.',remove:'Đã cập nhật danh sách.'})[op];loadFriends()}
   }catch(e){if(row.isConnected){row.querySelectorAll('button').forEach(x=>x.disabled=false);row.querySelector('p')?.remove();const err=document.createElement('p');err.textContent=e.message;row.append(err)}}
  }
  row.append(b)
 }
 if(p.state==='new')control('Kết bạn','invite')
 if(p.state==='sent')control('Hủy lời mời','remove')
 if(p.state==='incoming'){control('Đồng ý','accept');control('Từ chối','remove')}
 if(p.state==='friend'){control('Nhắn tin','talk');if(!chatOnly)control('Hủy kết bạn','remove')}
 parent.append(row)
}
async function loadFriends(){
 const strip=$('buddies'),listBox=$('friendsList'),box=strip||listBox
 if(!box?.isConnected)return
 try{
  const {people,id}=await messageAPI('friends')
  if(!box.isConnected)return
  const incoming=people.filter(p=>p.state==='incoming'),friends=people.filter(p=>p.state==='friend')
  if(strip){
   const first=strip.firstElementChild
   if(incoming.length)first.lastElementChild.textContent='Lời mời '+incoming.length
   for(const p of friends){
    const b=document.createElement('button')
    b.className='bubble';b.innerHTML=portrait(p.uid)+'<span>'+esc(p.name)+'</span>'
    b.onclick=()=>talkTo(p);strip.append(b)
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
