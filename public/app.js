import {topics} from './topics.js'
import {illustrate} from './art.js'
import {icon} from './icons.js'
import {login} from './login.js'

const $=s=>document.querySelector(s),main=$('main'),modal=$('dialog')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
function get(key,fallback){try{return JSON.parse(localStorage.getItem('nx:'+key))??fallback}catch{return fallback}}
function put(key,value){try{localStorage.setItem('nx:'+key,JSON.stringify(value));return true}catch{return false}}
const attempted=new Set()
const saved=new Set(get('saved',[]))
let member=null,mode=get('mode','grid'),feed=[],more=false,offline=false,timer,loading=true,cursor=''
const find=id=>feed.find(p=>p.id===id)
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
 $('nav').innerHTML=[['/','home','Bảng tin'],['/kham-pha','explore','Khám phá'],['/da-luu','save','Đã lưu'],['/thu-vien','list','Thư viện']].map(([href,s,name])=>`<a href="${href}" class="${here===href||href==='/'&&here.startsWith('/chu-de/')?'on':''}">${icon(s,19)}${name}</a>`).join('')
 $('.actions').innerHTML=btn('search','Tìm kiếm','search','search')+
 (member?`<button class="avatar" data-do="profile" aria-label="Tài khoản">${esc(member.name[0].toUpperCase())}</button>`:'<button data-do="login" class="signin">'+icon('user')+'<span>Đăng nhập</span></button>')+
 `<a class="primary" href="/viet">${icon('pen',17)}Viết bài</a>`
 $('#topics').innerHTML=['/','/home','/kham-pha'].includes(here)||here.startsWith('/chu-de/')?`<div class="categories"><a href="/" class="${!here.startsWith('/chu-de/')?'active':''}">Tất cả</a>${Object.entries(topics).map(([key,name])=>`<a class="${here.endsWith('/'+key)?'active':''}" href="/chu-de/${key}">${name}</a>`).join('')}</div>`:''
 const active=$('.categories .active')
 if(active)active.parentElement.scrollLeft=Math.max(0,active.offsetLeft-45)
}

const follows=new Set(get('following',[]))
let recent=get('history',[])
const pages=[
 ['chu-de','Chuyên mục','grid'],['theo-doi','Đang theo dõi','star'],['lich-su','Đã đọc','time'],['da-luu','Đã lưu','save'],['ban-nhap','Bản nháp','pen'],['cua-toi','Bài của tôi','user'],['cai-dat','Cài đặt','list'],['tro-giup','Trợ giúp','explore']
]
const covers=[1,5,2,7,3,4,6]
const links=rows=>rows.map(([key,label,s])=>`<a class="shortcut" href="/${key}"><span>${icon(s)}</span>${label}${icon('right',17)}</a>`).join('')
const follow=id=>`<button class="follow" data-follow="${id}" aria-pressed="${follows.has(id)}">${follows.has(id)?'✓ Đang theo dõi':'+ Theo dõi'}</button>`
function directory(){
 return `<div class="tiles">${Object.entries(topics).map(([id,name],i)=>`<div class="tile"><a href="/chu-de/${id}">${art({cover:covers[i]})}<strong>${name}</strong></a>${follow(id)}</div>`).join('')}</div>`
}
function welcome(){
 return `<section class="welcome"><div class="scene">${art({cover:0})}<div class="sparks">${Array.from({length:16},(_,i)=>`<i style="left:${(i*37)%99}%;animation-delay:-${i*.65}s"></i>`).join('')}</div>
 <div class="invite"><small><em></em> Cộng đồng Noxeras</small><h1>Chuyện hôm nay,<br>bạn kể nhé?</h1><a href="/viet">${icon('pen',17)}Viết bài mới</a></div></div>
 <div class="shelf"><h2>Góc của bạn</h2>${links([pages[1],pages[2],pages[4],pages[6]])}</div></section>`
}
function home(){
 return welcome()+(feed.length||loading||offline?results('Mới nhất',feed,'Chưa có bài viết.'):`<div class="row"><h2>Khám phá chủ đề</h2><a href="/chu-de">Xem tất cả →</a></div>${directory()}<div class="empty">Chưa có bài viết cộng đồng. <a href="/viet">Đăng bài đầu tiên</a></div>`)
}
const preferences={night:'Giao diện tối',large:'Chữ lớn khi đọc',still:'Giảm chuyển động'}
function applyPrefs(){
 for(const k of Object.keys(preferences))document.documentElement.classList.toggle(k,get(k,false))
}
applyPrefs()
function custom(here){
 const title=pages.find(([k])=>here==='/'+k)?.[1]||'Thư viện'
 const heading=`<div class="row"><h2>${title}</h2></div>`
 if(here==='/thu-vien')return heading+`<div class="menu">${links(pages)}</div>`
 if(here==='/chu-de')return heading+directory()
 if(here==='/theo-doi')return (follows.size?results(title,feed.filter(p=>follows.has(p.topic)),'Chưa có bài trong các chủ đề bạn theo dõi.'):heading)+`<h3 class="space">Chọn chủ đề bạn quan tâm</h3>`+directory()
 if(here==='/lich-su'){
  if(!loading)for(const id of recent)if(!find(id)&&!attempted.has(id)){
   attempted.add(id);loadOne(id).then(()=>{if(path()===here&&find(id))render()})
  }
  return results(title,recent.map(find).filter(Boolean),'Các bài bạn đã đọc sẽ xuất hiện tại đây.',false)+(recent.length?'<button class="secondary load" data-do="clear">Xóa lịch sử đọc</button>':'')
 }
 if(here==='/ban-nhap'){
  if(!member)return heading+gate()
  const draft=get('draft:'+member.id+':new',null)
  return heading+(draft?`<div class="panel"><small>Đang viết trên thiết bị này</small><h2>${esc(draft.title||'Chưa đặt tiêu đề')}</h2><p>${esc(draft.body.slice(0,220))}</p><a href="/viet" class="primary">Viết tiếp</a></div>`:'<p class="empty">Bạn chưa có bản nháp mới. <a href="/viet">Bắt đầu viết</a></p>')
 }
 if(here==='/cai-dat')return heading+`<div class="panel">${Object.entries(preferences).map(([k,v])=>`<label class="setting">${v}<input type="checkbox" data-pref="${k}" ${get(k,false)?'checked':''}></label>`).join('')}<small>Áp dụng trên trình duyệt này.</small></div>`
 if(here==='/tro-giup')return heading+[
  ['Làm sao để đăng bài?','Chọn Viết bài, đăng nhập Google nếu cần, chọn chủ đề và ảnh bìa. Nhập tiêu đề từ 5 ký tự, nội dung từ 20 ký tự rồi bấm Đăng bài.'],
  ['Ai có thể đọc bài?','Bài đã đăng hiển thị công khai cùng tên Google của bạn. Mở Thư viện → Bài của tôi để chỉnh sửa hoặc xóa.'],
  ['Bản nháp được lưu ở đâu?','Bản nháp bài mới tự lưu trên trình duyệt hiện tại. Đăng nhập đúng tài khoản trên cùng thiết bị để tiếp tục viết.'],
  ['Làm sao để tùy chỉnh bảng tin?','Chọn Theo dõi bên dưới các chuyên mục yêu thích. Vào Thư viện → Đang theo dõi để đọc các bài thuộc chủ đề đã chọn.']
 ].map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')
}
function gate(){
 return `<div class="panel gate"><img src="/mark.svg" width="52" alt=""><h2>Tham gia Noxeras</h2><p>Đăng nhập Google để viết bài và quản lý nội dung của bạn.</p><button class="primary" data-do="login">Đăng nhập</button></div>`
}
document.addEventListener('change',e=>{
 const key=e.target.dataset.pref
 if(Object.hasOwn(preferences,key)){put(key,e.target.checked);applyPrefs()}
})
window.addEventListener('scroll',()=>{
 const height=document.documentElement.scrollHeight-innerHeight
 $('#progress').style.transform=`scaleX(${height>0&&path().startsWith('/bai/')?scrollY/height:0})`
 $('#top').hidden=scrollY<500
},{passive:true})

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
 const all=feed
 $('#matches').innerHTML=results(q?'Kết quả tìm kiếm':'Khám phá',all.filter(p=>normalize([p.title,p.author,topics[p.topic],p.body].join(' ')).includes(normalize(q))),'Chưa tìm thấy bài phù hợp. Thử từ khóa khác.')
 illustrate()
}
function article(p){
 recent=[p.id,...recent.filter(x=>x!==p.id)].slice(0,30)
 put('history',recent)
 const mine=member&&member.id===p.authorId
 return `<article class="detail"><a class="back" href="/chu-de/${p.topic}">${icon('left',16)}${topics[p.topic]}</a><h1>${esc(p.title)}</h1><div class="byline">${meta(p)}${bookmark(p)}${btn('share','Chia sẻ','share')}</div>
 ${mine||member?.admin&&p.authorId?`<div class="tools">${mine?'<button data-do="edit">Chỉnh sửa</button>':''}<button data-do="delete">Xóa bài</button></div>`:''}
 ${art(p)}<div class="prose">${p.body.split(/\n{2,}/).map((s,i)=>!p.authorId&&i&&s.length<60?`<h3>${esc(s)}</h3>`:`<p>${esc(s)}</p>`).join('')}</div>
 ${p.updated?'<small>Đã chỉnh sửa</small>':''}<a class="back" href="/">${icon('left')}Về bảng tin</a></article>`
}
function render(){
 header()
 $('#progress').style.transform='scaleX(0)'
 let here=path(), id=here.split('/')[2], items=feed
 document.title='Noxeras · Bảng tin'
 const extra=custom(here)
 if(extra){main.innerHTML=extra;document.title=($('main h2')?.textContent||'Thư viện')+' · Noxeras'}
 else if(here==='/'||here==='/home'){
  main.innerHTML=home()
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
  main.innerHTML=follow(id)+results(topics[id],items.filter(p=>p.topic===id),'Chưa có bài trong chuyên mục này.')
 }else if(here.startsWith('/bai/')){
  const p=find(id)
  if(p){main.innerHTML=article(p);document.title=p.title+' · Noxeras'}
  else main.innerHTML=`<p class="empty">${loading?'Đang tải…':'Không tìm thấy bài viết.'} <a href="/">Về bảng tin</a></p>`
 }else if(here==='/viet'||here==='/login'){
  if(loading){main.innerHTML='<p class="empty">Đang tải…</p>';return}
  if(here==='/viet'){
   if(member){editor();return}
   main.innerHTML=gate()
  }else{
   const next=new URLSearchParams(location.search).get('next')
   const dest=['/viet','/ban-nhap','/cua-toi','/da-luu','/thu-vien'].includes(next)?next:'/'
   if(member)return go(dest,true)
   signIn(dest)
  }
 }else if(here==='/dieu-khoan'||here==='/quyen-rieng-tu'){
  main.innerHTML='<div class="detail prose">'+(here==='/dieu-khoan'?'<h1>Quy tắc cộng đồng</h1><p>Chia sẻ nội dung bạn có quyền sử dụng, ghi nguồn rõ ràng và tôn trọng người đọc. Không đăng thông tin riêng tư, spam, lừa đảo, nội dung trái pháp luật hoặc quấy rối người khác.</p><p>Tác giả có thể sửa hoặc xóa bài của mình. Quản trị viên có thể gỡ bài vi phạm.</p>':'<h1>Quyền riêng tư</h1><p>Noxeras dùng Google và Firebase để đăng nhập, Cloudflare Turnstile để xác minh và cookie phiên trong tối đa 7 ngày. Bài đăng, tên hiển thị, mã tác giả công khai và thời gian đăng được hiển thị cho mọi người. Máy chủ lưu mã tài khoản để quản lý quyền chỉnh sửa và giới hạn tần suất.</p><p>Lịch sử đọc, chủ đề theo dõi, cài đặt, danh sách đã lưu và bản nháp nằm trên trình duyệt của bạn. Nếu dùng chung thiết bị, hãy xóa dữ liệu trang web khi rời máy. Bạn có thể mở Bài của tôi để xóa bài đã đăng.</p>')+'</div>'
 }else main.innerHTML='<p class="empty"><a href="/">Về bảng tin</a></p>'
 illustrate()
}


function dialog(title,content){
 if(modal.open)modal.close()
 modal.innerHTML=`<div class="row"><h2 id="modalTitle">${esc(title)}</h2>${btn('close','Đóng','close')}</div>${content}`
 modal.showModal()
}
function signIn(dest){
 document.title='Đăng nhập · Noxeras'
 main.innerHTML='<section class="panel auth"><img src="/mark.svg" width="48" alt=""><h2>Đăng nhập với Google</h2><div class="login"><p>Đang tải bước xác minh…</p><aside></aside><section></section><button class="secondary" hidden></button></div><small>Khi tiếp tục, bạn đồng ý với <a href="/dieu-khoan">quy tắc cộng đồng</a> và <a href="/quyen-rieng-tu">chính sách riêng tư</a>.</small></section>'
 login($('.login'),async data=>{
  member=await api('login',data)
  if(path()==='/login')go(dest,true)
  else header()
  toast('Đã đăng nhập')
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
 <label>Nội dung <small id="counter"></small><textarea name="body" rows="10" minlength="20" maxlength="12000" required placeholder="Viết ít nhất 20 ký tự…">${esc(value.body)}</textarea></label>
 <div class="row"><small id="draft">Công khai với tên ${esc(member.name)}</small><button class="primary" type="submit">${post?'Lưu thay đổi':'Đăng bài'}</button></div></form>`
 illustrate()
 const form=$('.editor')
 const data=()=>{const d=Object.fromEntries(new FormData(form));return {...d,cover:+d.cover,version:post?.updated||post?.created||0}}
 const count=()=>$('#counter').textContent=form.elements.body.value.length+' / 12.000'
 count()
 form.oninput=()=>{count();$('#draft').textContent=put(key,data())?'Đã lưu nháp trên thiết bị':'Không lưu được bản nháp'}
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
 if(!get('still',false)&&!matchMedia('(prefers-reduced-motion: reduce)').matches)main.animate([{opacity:.35,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'})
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
  if(el.dataset.follow){
   const k=el.dataset.follow
   if(follows.has(k))follows.delete(k);else follows.add(k)
   put('following',[...follows]);el.outerHTML=follow(k)
   if(path()==='/theo-doi')render()
   toast(follows.has(k)?'Đã theo dõi '+topics[k]:'Đã bỏ theo dõi')
  }else if(action==='clear'){recent=[];put('history',[]);render()}
  else if(action==='top')window.scrollTo({top:0,behavior:get('still',false)||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  else if(['grid','list'].includes(action)){mode=action;put('mode',mode);render()}
  else if(action==='search'){go('/kham-pha');$('#query').focus()}
  else if(action==='login'&&path()!=='/login')go('/login?next='+encodeURIComponent(path()))
  else if(action==='close')modal.close()
  else if(action==='profile')dialog(member.name,'<a class="secondary" href="/ban-nhap">Bản nháp</a><a class="secondary" href="/cua-toi">Bài của tôi</a><button class="secondary" data-do="logout">Đăng xuất</button>')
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

