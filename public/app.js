import {topics,stories} from './stories.js'
import {illustrate} from './art.js'
import {icon} from './icons.js'
import {login} from './login.js'

const $=s=>document.querySelector(s),main=$('main'),modal=$('dialog')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
function get(key,fallback){try{return JSON.parse(localStorage.getItem('nx:'+key))??fallback}catch{return fallback}}
function put(key,value){try{localStorage.setItem('nx:'+key,JSON.stringify(value));return true}catch{return false}}
const attempted=new Set()
const saved=new Set(get('saved',[]))
let member=null,mode=get('mode','grid'),slide=0,feed=[],more=false,offline=false,timer,loading=true,cursor=''
const find=id=>[...feed,...stories].find(p=>p.id===id)
const path=()=>location.pathname
const url=p=>'/bai/'+p.id
const art=p=>`<canvas data-art="${+p.cover}" aria-hidden="true"></canvas>`
const category=p=>`<span class="tag ${esc(p.topic)}">${esc(p.topic==='ai'?'AI':topics[p.topic])}</span>`
const read=p=>Math.max(1,Math.ceil(p.body.split(/\s+/).length/210))+' phút đọc'
const date=p=>new Date(p.created).toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'})
const meta=p=>`<div class="meta">${p.authorId?'':'<img src="/mark.svg" alt="">'}<b>${esc(p.author)}</b><i></i>${date(p)}<i></i>${read(p)}</div>`
const btn=(action,label,svg,cls='')=>`<button type="button" data-do="${action}" class="${cls}" aria-label="${label}" title="${label}">${icon(svg)}</button>`
const bookmark=p=>`<button data-save="${esc(p.id)}" aria-label="${saved.has(p.id)?'Bỏ lưu':'Lưu bài'}" aria-pressed="${saved.has(p.id)}" class="bookmark">${icon('save',18)}</button>`
function toast(message){
 clearTimeout(timer);$('#notice').textContent=message;$('#notice').hidden=false
 timer=setTimeout(()=>$('#notice').hidden=true,3600)
}
async function api(op,data){
 const response=await fetch('/api/news?op='+op,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const result=await response.json()
 if(!response.ok){
  if(response.status===401){member=null;header()}
  throw Error(result.message||'Vui lòng thử lại.')
 }
 return result
}
function header(){
 const here=path()
 $('nav').innerHTML=[['/','home','Bảng tin'],['/kham-pha','explore','Khám phá'],['/da-luu','save','Đã lưu']].map(([href,s,name])=>`<a href="${href}" class="${here===href||href==='/'&&here.startsWith('/chu-de/')?'on':''}">${icon(s,19)}${name}</a>`).join('')
 $('.actions').innerHTML=btn('search','Tìm kiếm','search','search')+
 (member?`<button class="avatar" data-do="profile" aria-label="Tài khoản">${esc(member.name[0].toUpperCase())}</button>`:'<button data-do="login" class="signin">'+icon('user')+'<span>Đăng nhập</span></button>')+
 `<a class="primary" href="/viet">${icon('pen',17)}Viết bài</a>`
 $('#topics').innerHTML=['/','/home','/kham-pha'].includes(here)||here.startsWith('/chu-de/')?`<div class="categories"><a href="/" class="${!here.startsWith('/chu-de/')?'active':''}">Tất cả</a>${Object.entries(topics).map(([key,name])=>`<a class="${here.endsWith('/'+key)?'active':''}" href="/chu-de/${key}">${name}</a>`).join('')}</div>`:''
 const active=$('.categories .active')
 if(active)active.parentElement.scrollLeft=Math.max(0,active.offsetLeft-45)
}
const featured=[stories[0],stories[5],stories[4]]
function hero(){
 const p=featured[slide]
 return `<div class="hero">${art(p)}<a href="${url(p)}"><span class="flag">${icon('star',14)}Tiêu điểm</span><div class="heroText"><small>${topics[p.topic]}</small><h1>${p.title}</h1>${meta(p)}</div></a><div class="arrows">${btn('prev','Bài trước','left')}${btn('next','Bài sau','right')}</div><div class="dots">${featured.map((_,i)=>`<button aria-label="Tiêu điểm ${i+1}" data-do="slide${i}" class="${slide===i?'current':''}"></button>`).join('')}</div></div>`
}
function highlights(){
 return `<div class="lead">${hero()}<aside class="highlights"><h2>${icon('trend',25)}Đáng chú ý</h2>${stories.slice(1,4).map(p=>`<a href="${url(p)}"><div>${category(p)}<h3>${p.title}</h3><small>${read(p)}</small></div>${art(p)}</a>`).join('')}</aside></div>`
}
function card(p){
 return `<article class="card"><a href="${url(p)}"><div class="pic">${art(p)}</div><div class="summary">${category(p)}<h3>${esc(p.title)}</h3><p>${esc(p.body.slice(0,180))}</p>${meta(p)}</div></a>${bookmark(p)}</article>`
}
const switches=()=>`<div class="switch">${btn('grid','Dạng lưới','grid',mode==='grid'?'selected':'')}${btn('list','Dạng danh sách','list',mode==='list'?'selected':'')}</div>`
function results(title,items,empty,loadMore=true){
 return `<div class="row"><h2>${esc(title)}</h2>${switches()}</div><div class="cards ${mode}">${items.map(card).join('')}</div>${!items.length?`<p class="empty">${loading?'Đang tải…':empty}</p>`:''}${loadMore&&more?'<button data-do="more" class="secondary load">Xem thêm</button>':''}${offline?'<p class="empty">Chưa tải được bài cộng đồng. <button data-do="reload">Thử lại</button></p>':''}`
}
function choose(){
 const q=($('#query')?.value||'').trim()
 const normalize=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d')
 const all=[...feed,...stories]
 $('#matches').innerHTML=results(q?'Kết quả tìm kiếm':'Khám phá',all.filter(p=>normalize([p.title,p.author,topics[p.topic],p.body].join(' ')).includes(normalize(q))),'Chưa tìm thấy bài phù hợp. Thử từ khóa khác.')
 illustrate()
}
function article(p){
 const mine=member&&member.id===p.authorId
 return `<article class="detail"><a class="back" href="/chu-de/${p.topic}">${icon('left',16)}${topics[p.topic]}</a><h1>${esc(p.title)}</h1><div class="byline">${meta(p)}${bookmark(p)}${btn('share','Chia sẻ','share')}</div>
 ${mine||member?.admin&&p.authorId?`<div class="tools">${mine?'<button data-do="edit">Chỉnh sửa</button>':''}<button data-do="delete">Xóa bài</button></div>`:''}
 ${art(p)}<div class="prose">${p.body.split(/\n{2,}/).map((s,i)=>!p.authorId&&i&&s.length<60?`<h3>${esc(s)}</h3>`:`<p>${esc(s)}</p>`).join('')}</div>
 ${p.updated?'<small>Đã chỉnh sửa</small>':''}<a class="back" href="/">${icon('left')}Về bảng tin</a></article>`
}
function render(){
 header()
 let here=path(), id=here.split('/')[2], items=[...feed,...stories]
 document.title='Noxeras · Bảng tin'
 if(here==='/'||here==='/home'){
  main.innerHTML=highlights()+results('Mới nhất',[...feed,...stories.slice(4),...stories.slice(1,4),stories[0]],'Chưa có bài viết.')
 }else if(here==='/kham-pha'){
  const value=new URLSearchParams(location.search).get('q')||''
  main.innerHTML=`<label class="query">${icon('search')}<input type="search" id="query" placeholder="Tìm bài viết, chủ đề, tác giả…" value="${esc(value)}" aria-label="Tìm kiếm"></label><div id="matches"></div>`
  choose()
  $('#query').oninput=()=>{history.replaceState({},'',here+'?q='+encodeURIComponent($('#query').value));choose()}
 }else if(here==='/da-luu'){
  if(!loading)for(const id of saved)if(!find(id)&&!attempted.has(id)){
   attempted.add(id)
   loadOne(id).then(()=>{if(path()==='/da-luu'&&find(id))render()})
  }
  main.innerHTML=results('Đã lưu',[...saved].reverse().map(find).filter(Boolean),'Bạn chưa lưu bài nào trên thiết bị này.',false)
 }else if(here==='/cua-toi'){
  main.innerHTML=member?results('Bài của tôi',feed.filter(p=>p.authorId===member.id),'Bạn chưa đăng bài nào.'):'<button class="primary load" data-do="login">Đăng nhập</button>'
 }else if(here.startsWith('/chu-de/')&&Object.hasOwn(topics,id)){
  main.innerHTML=results(topics[id],items.filter(p=>p.topic===id),'Chưa có bài trong chuyên mục này.')
 }else if(here.startsWith('/bai/')){
  const p=find(id)
  if(p){main.innerHTML=article(p);document.title=p.title+' · Noxeras'}
  else main.innerHTML=`<p class="empty">${loading?'Đang tải…':'Không tìm thấy bài viết.'} <a href="/">Về bảng tin</a></p>`
 }else if(here==='/viet'||here==='/login'){
  if(member){if(here==='/login')return go('/',true);editor();return}
  main.innerHTML='<div class="gate"><h2>Tham gia Noxeras</h2><p>Đăng nhập bằng Google để viết và quản lý bài của bạn.</p><button class="primary" data-do="login">Đăng nhập</button></div>'
  if(!loading&&!modal.open)signIn()
 }else if(here==='/dieu-khoan'||here==='/quyen-rieng-tu'){
  main.innerHTML='<div class="detail prose">'+(here==='/dieu-khoan'?'<h1>Quy tắc cộng đồng</h1><p>Chia sẻ nội dung bạn có quyền sử dụng, ghi nguồn rõ ràng và tôn trọng người đọc. Không đăng thông tin riêng tư, spam, lừa đảo, nội dung trái pháp luật hoặc quấy rối người khác.</p><p>Tác giả có thể sửa hoặc xóa bài của mình. Quản trị viên có thể gỡ bài vi phạm.</p>':'<h1>Quyền riêng tư</h1><p>Noxeras dùng Google và Firebase để đăng nhập, Cloudflare Turnstile để xác minh và cookie phiên trong tối đa 7 ngày. Bài đăng, tên hiển thị, mã tác giả công khai và thời gian đăng được hiển thị cho mọi người. Máy chủ lưu mã tài khoản để quản lý quyền chỉnh sửa và giới hạn tần suất.</p><p>Danh sách đã lưu và bản nháp nằm trên trình duyệt của bạn. Nếu dùng chung thiết bị, hãy xóa dữ liệu trang web khi rời máy. Bạn có thể mở Bài của tôi để xóa bài đã đăng.</p>')+'</div>'
 }else main.innerHTML='<p class="empty"><a href="/">Về bảng tin</a></p>'
 illustrate()
}


function dialog(title,content){
 if(modal.open)modal.close()
 modal.innerHTML=`<div class="row"><h2 id="modalTitle">${esc(title)}</h2>${btn('close','Đóng','close')}</div>${content}`
 modal.showModal()
}
function signIn(){
 dialog('Đăng nhập','<div class="login"><p>Đang tải bước xác minh…</p><aside></aside><section></section><button class="secondary" hidden></button></div><small>Khi tiếp tục, bạn đồng ý với <a href="/dieu-khoan">quy tắc cộng đồng</a> và <a href="/quyen-rieng-tu">chính sách riêng tư</a>.</small>')
 login($('.login'),async data=>{
  member=await api('login',data)
  modal.close();render();toast('Đã đăng nhập')
 })
}
function editor(post){
 const key='draft:'+member.id+':'+(post?.id||'new')
 const draft=get(key,null)
 const value=draft&&draft.version===(post?.updated||post?.created||0)?draft:post||{title:'',body:'',topic:'doi-song',cover:0}
 main.innerHTML=`<form class="editor"><h1>${post?'Chỉnh sửa bài':'Viết bài mới'}</h1>
 <label>Tiêu đề<input name="title" minlength="5" maxlength="140" required placeholder="Đặt tiêu đề cho bài viết" value="${esc(value.title)}"></label>
 <label>Chuyên mục<select name="topic">${Object.entries(topics).map(([id,name])=>`<option ${value.topic===id?'selected':''} value="${id}">${name}</option>`).join('')}</select></label>
 <fieldset><legend>Ảnh bìa</legend>${Array.from({length:8},(_,cover)=>`<label><input aria-label="Bìa ${cover+1}" name="cover" type="radio" value="${cover}" ${value.cover===cover?'checked':''}>${art({cover})}</label>`).join('')}</fieldset>
 <label>Nội dung<textarea name="body" rows="10" minlength="20" maxlength="12000" required placeholder="Viết ít nhất 20 ký tự…">${esc(value.body)}</textarea></label>
 <div class="row"><small id="draft">Công khai với tên ${esc(member.name)}</small><button class="primary" type="submit">${post?'Lưu thay đổi':'Đăng bài'}</button></div></form>`
 illustrate()
 const form=$('.editor')
 const data=()=>{const d=Object.fromEntries(new FormData(form));return {...d,cover:+d.cover,version:post?.updated||post?.created||0}}
 form.oninput=()=>$('#draft').textContent=put(key,data())?'Đã lưu nháp trên thiết bị':'Không lưu được bản nháp'
 form.onsubmit=async e=>{
  e.preventDefault()
  const payload=data()
  if(payload.title.trim().length<5||payload.body.trim().length<20)return toast('Tiêu đề cần 5 ký tự và nội dung cần 20 ký tự.')
  const button=form.querySelector('button')
  button.disabled=true
  try{
   const p=await api(post?'edit&id='+post.id:'create',payload)
   put(key,null)
   feed=[p,...feed.filter(x=>x.id!==p.id)].sort((a,b)=>b.created-a.created)
   if(form.isConnected)go(url(p),true)
   toast(post?'Đã cập nhật':'Đã đăng bài')
  }catch(err){toast(err.message);button.disabled=false}
 }
}
async function getPage(){
 try{
  const result=await api('list'+(cursor?'&before='+cursor:''))
  const ids=new Set(feed.map(p=>p.id))
  feed.push(...result.posts.filter(p=>!ids.has(p.id)))
  feed.sort((a,b)=>b.created-a.created)
  cursor=result.posts.at(-1)?.id
  more=result.more;offline=false
 }catch{offline=true}
}
async function loadOne(id){
 if(!find(id)&&/^\d{13}-[0-9a-f]{20}$/.test(id)){
  try{const p=await api('article&id='+id);if(!find(id))feed.push(p)}catch{}
 }
}
function go(href,replace=false){
 modal.close()
 history[replace?'replaceState':'pushState']({},'',href)
 render();window.scrollTo(0,0)
}
window.onpopstate=()=>{modal.close();render()}
document.addEventListener('click',async e=>{
 const a=e.target.closest('a[href]')
 if(a&&a.origin===location.origin&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){
  e.preventDefault();go(a.href);return
 }
 const el=e.target.closest('button')
 if(!el)return
 const {do:action,save}=el.dataset
 const p=find(path().split('/')[2])
 if(save){
  const was=saved.has(save)
  if(was)saved.delete(save);else saved.add(save)
  toast(put('saved',[...saved])?(was?'Đã bỏ lưu':'Đã lưu trên thiết bị'):'Chỉ lưu được trong phiên này')
  if(path()==='/da-luu')render()
  else document.querySelectorAll('[data-save]').forEach(b=>{if(b.dataset.save===save)b.outerHTML=bookmark(find(save))})
  return
 }
 try{
  if(action==='next'||action==='prev'||action?.startsWith('slide')){
   slide=action.startsWith('slide')?+action.at(-1):(slide+(action==='next'?1:2))%3
   $('.hero').outerHTML=hero();illustrate()
  }else if(['grid','list'].includes(action)){mode=action;put('mode',mode);render()}
  else if(action==='search'){go('/kham-pha');$('#query').focus()}
  else if(action==='login')signIn()
  else if(action==='close')modal.close()
  else if(action==='profile')dialog(member.name,'<a class="secondary" href="/cua-toi">Bài của tôi</a><button class="secondary" data-do="logout">Đăng xuất</button>')
  else if(action==='logout'){await api('logout',{});member=null;go('/')}
  else if(action==='more'){el.disabled=true;await getPage();render()}
  else if(action==='reload')location.reload()
  else if(action==='edit')editor(p)
  else if(action==='delete')dialog('Xóa bài viết?','<p>Bài viết sẽ bị gỡ khỏi bảng tin.</p><button data-do="confirm" class="primary">Xóa bài</button>')
  else if(action==='confirm'){
   await api('delete&id='+p.id,{version:p.updated||p.created})
   feed=feed.filter(x=>x.id!==p.id);saved.delete(p.id);put('saved',[...saved]);go('/',true);toast('Đã xóa bài')
  }else if(action==='share'){
   if(navigator.share)await navigator.share({title:p.title,url:location.href})
   else{await navigator.clipboard.writeText(location.href);toast('Đã sao chép liên kết')}
  }
 }catch(err){modal.close();if(err.name!=='AbortError')toast(err.message)}
})
render()
Promise.all([getPage(),api('me').then(u=>member=u).catch(()=>{})]).then(async()=>{
 await loadOne(path().split('/')[2])
 feed.sort((a,b)=>b.created-a.created)
 loading=false
 if(!$('.editor')&&!modal.open&&document.activeElement!==$('#query'))render()
 else {header();if($('#query'))choose()}
})

