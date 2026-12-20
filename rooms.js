let activeRoom
const roomTitle={party:'Tổ đội',community:'Cộng đồng',group:'Nhóm chat'}
const finder=label=>'<div class="finder">'+glyph('search')+'<input id="filterLocal" type="search" aria-label="'+label+'" placeholder="'+label+'"></div>'
function filterInbox(){
 const field=$('filterLocal')
 if(field){field.hidden=false;field.focus()}
 else {render('chat');$('filterLocal').focus()}
}
function searchRows(root,field){
 const q=field.value.trim().toLowerCase()
 for(const row of root.querySelectorAll('[data-match]'))row.hidden=!row.dataset.match.toLowerCase().includes(q)
}
function showInbox(){
 const box=$('inbox')
 activeRoom=null
 box.innerHTML=finder('Tìm cuộc trò chuyện')+'<div class="rows">'+line('party','group','Bắt đầu tổ đội','Chọn tối đa 5 bạn')+line('teams','planet','Cộng đồng','Khám phá nhóm của bạn')+'</div><nav class="mailTabs"><button aria-pressed="true">Hộp thư</button><button>Đã gửi</button><button>Chưa đọc</button><button>Lưu trữ</button></nav><div id="threads"><p class="status">Đang tải</p><div></div></div>'
 const el=$('threads'),field=$('filterLocal')
 const tabs=box.querySelectorAll('.mailTabs button')
 let mode=0,all=[],prev=''
 const key=(r,flag)=>localKey(flag+'.'+(r.id||r.uid))
 function paint(){
  const shown=all.filter(r=>{
   const saved=Number(read(key(r,'archive'))||0)>=r.at
   if(mode===3)return saved
   if(mode===1)return r.from===activeUID
   if(mode===2)return !saved&&r.from!==activeUID&&Number(read(key(r,'seen'))||0)<r.at
   return !saved
  })
  el.firstChild.textContent=shown.length?'':'Không có cuộc trò chuyện trong mục này.'
  el.lastChild.innerHTML=shown.map(r=>'<div class="mailItem" data-match="'+esc(r.title||[r.display,r.name].join(' '))+'"><button class="thread">'+(r.kind?roomIcon(r):portrait(r.uid))+'<span><b>'+esc(r.title||r.display||r.name)+publisherBadge(r.uid)+'</b><em>'+esc(r.kind?roomTitle[r.kind]+' • '+r.members.length+' thành viên':r.text)+'</em></span></button><button class="mailSave">'+(mode===3?'Khôi phục':'Lưu trữ')+'</button></div>').join('')
  el.querySelectorAll('.mailItem').forEach((row,i)=>{
   const r=shown[i]
   row.firstChild.onclick=()=>{write(key(r,'seen'),r.at);r.kind?openRoom(r):talkTo(r)}
   row.lastChild.onclick=()=>{write(key(r,'archive'),mode===3?null:r.at);mode=mode===1?0:mode;tabs[mode].click()}
  })
  searchRows(el,field)
 }
 tabs.forEach((t,i)=>t.onclick=()=>{mode=i;tabs.forEach(b=>b.setAttribute('aria-pressed',String(b===t)));paint()})
 field.oninput=()=>searchRows(el,field)
 watchChat(el,async()=>{
  const [rows,rooms,{values}]=await Promise.all([messageAPI('list'),messageAPI('rooms'),messageAPI('preferences')])
  if(!el.isConnected)return
  if(values.preview===false)rows.forEach(r=>r.text='Tin nhắn mới')
  all=rooms.concat(rows).sort((a,b)=>b.at-a.at)
  if(prev===JSON.stringify(all)&&!el.firstChild.textContent.startsWith('Không tải'))return
  prev=JSON.stringify(all);paint()
 })
}
function roomIcon(room){return '<span class="tileIcon">'+glyph(room.kind==='community'?'planet':'group')+'</span>'}
function openRoom(room){
 if(page!=='chat')render('chat')
 activeRoom=room
 conversation(room.id,room.title,true)
}
function roomList(box,rooms){
 box.innerHTML=rooms.length?'':'<p>Chưa có cộng đồng.</p>'
 for(const r of rooms){
  const b=document.createElement('button')
  b.className='thread';b.dataset.match=r.title
  b.innerHTML=roomIcon(r)+'<span><b>'+esc(r.title)+'</b><em>'+r.members.length+' thành viên</em></span>'+icon('right')
  b.onclick=()=>openRoom(r);box.append(b)
 }
}
async function teamList(){
 const box=$('teamRows'),field=$('filterLocal')
 field.oninput=()=>searchRows(box,field)
 try{
  const rooms=await messageAPI('rooms')
  if(box.isConnected){roomList(box,rooms.filter(r=>r.kind==='community'));field.oninput()}
 }catch(e){box.textContent=e.message}
}
async function composeRoom(){
 const box=$('picks'),chosen=new Map(),field=$('filterLocal'),submit=$('createSpace'),slots=$('choices'),label=$('spaceName')
 const kind=page==='party'?'party':page==='createTeam'?'community':'group'
 field.oninput=()=>searchRows(box,field)
 function update(){
  slots.innerHTML='<b>'+chosen.size+'/5</b>'+Array.from(chosen.values(),p=>'<button aria-label="Bỏ '+esc(p.name)+'">'+portrait(p.uid)+'</button>').join('')+'<i></i>'.repeat(5-chosen.size)
  slots.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{chosen.delete([...chosen.keys()][i]);update()})
  for(const b of box.querySelectorAll('button'))b.setAttribute('aria-pressed',chosen.has(b.dataset.id))
  submit.disabled=kind==='community'?!label.value.trim():!chosen.size
  label.hidden=kind==='group'&&chosen.size<2
 }
 label.oninput=update
 try{
  const {people}=await messageAPI('friends')
  if(!box.isConnected)return
  box.innerHTML=''
  for(const p of people.filter(p=>p.state==='friend')){
   const b=document.createElement('button')
   b.className='thread';b.dataset.match=[p.display,p.name].join(' ');b.dataset.id=p.uid
   b.innerHTML=portrait(p.uid)+userLabel(p)+icon('pass')
   b.onclick=()=>{if(chosen.has(p.uid))chosen.delete(p.uid);else if(chosen.size<5)chosen.set(p.uid,p);update()}
   box.append(b)
  }
  if(kind==='community')box.insertAdjacentHTML('beforebegin','<p>Thành viên được thêm sau này cũng có thể đọc lịch sử nhóm.</p>')
  if(!box.childElementCount)box.innerHTML=btn('friends','Thêm bạn','quick')
  update();field.oninput()
 }catch(e){box.textContent=e.message;return}
 submit.onclick=async()=>{
  if(chosen.size===1&&kind==='group')return talkTo([...chosen.values()][0])
  submit.disabled=true
  try{
   const title=label.value.trim()||roomTitle[kind]+' của '+person(active).name.slice(0,24)
   const room=await messageAPI('start',[...chosen.keys()],{title,kind})
   if(box.isConnected)openRoom(room)
  }catch(e){$('creationError')&&($('creationError').textContent=e.message);update()}
 }
}
async function roomDetails(){
 const r=activeRoom
 if(!r)return
 modal('<h2>'+esc(r.title)+'</h2><div id="memberRows"></div><p id="roomError"></p>'+btn('nx-leave','Rời nhóm'))
 const box=$('memberRows')
 try{
  const {people,id}=await messageAPI('friends')
  if(!box.isConnected||!sheet.open)return
  const name=uid=>uid===activeUID?id:people.find(x=>x.uid===uid)?.name||uid.replace(/^nxplayer_/,'').slice(-19)
  box.innerHTML=r.members.map(uid=>'<div class="thread">'+portrait(uid)+esc(name(uid))+(r.owner===uid?' (Chủ nhóm)':'')+'</div>').join('')
  if(r.owner===activeUID&&r.members.length<6)for(const p of people.filter(x=>x.state==='friend'&&!r.members.includes(x.uid))){
   const b=document.createElement('button');b.textContent='Thêm '+p.name
   b.onclick=async()=>{b.disabled=true;try{const updated=await messageAPI('extend',r.id,p.uid);if(activeRoom===r&&box.isConnected){activeRoom=updated;roomDetails()}}catch(e){b.textContent=e.message}}
   box.append(b)
  }
 }catch(e){box.textContent=e.message}
}
