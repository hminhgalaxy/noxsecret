const wardrobeTabs={
 all:'Tất cả',outfits:'Avatar',scene:'Hình nền',skin:'Thân',shirt:'Trang phục',hat:'Phụ kiện',gesture:'Hiệu ứng động',pose:'Biểu cảm',face:'Trang điểm'
}
const variants={
 shirt:['Cam','Tím','Xanh','Ngọc','Hồng','Đen','Sân cỏ','Bầu trời'],pants:['Cổ điển','Than','Trắng','Chàm'],
 skin:['Mặc định','Sáng','Mật ong','Nâu','Đồng'],hat:['Không','Kính đen','Tai nghe','Vương miện'],wings:['Không','Bình minh','Cực quang'],shape:['Nguyên bản','Gọn','Thể thao'],
 gesture:['Tự nhiên','Nhịp chân','Đung đưa'],pose:['Đứng','Xin chào','Ăn mừng','Nhảy'],
 face:['Tự nhiên','Má hồng','Tàn nhang','Sao nhỏ'],scene:['Tinh vân','Băng lam','Hoàng hôn']
}
const shades={shirt:['#ff7716','#8a45ef','#1987e6','#11afa2','#ef496f','#272337','#126548','#2560bd'],skin:['#ffc58b','#ffdfbd','#eaa46b','#8b513a','#bc7852'],pants:['#687893','#242437','#f0eefc','#3947ac']}
const partIcons={shape:'user',wings:'star',shirt:'shirt',pants:'shirt',skin:'user',hat:'medal',face:'star',pose:'user',gesture:'group',scene:'planet'}
function pickValue(key,uid=activeUID){const i=Number(read('nx.'+key+'.'+uid));return variants[key]?.[i]?i:0}
dockIcons.bag='M4 7h16l1 14H3L4 7M8 9V6a4 4 0 0 1 8 0v3'
dockIcons.sliders='M3 6h4m4 0h10M3 18h10m4 0h4M3 12h12m4 0h2M7 4h4v4H7zM15 10h4v4h-4zM13 16h4v4h-4z'
const gear={
 glasses:['Không','Kính tím','Kính lam'],classic:['Không','Áo sọc','Áo chữ V'],denim:['Không','Jeans xanh','Jeans đen'],hair:['Không','Tóc đen','Tóc bạc','Tóc nâu'],head:['Chuẩn','Tròn','Thon'],
 coat:['Không','Áo khoác đêm','Áo khoác tuyết'],shoe:['Chân trần','Giày đêm','Giày trắng','Giày tím'],
 neck:['Không','Khăn đỏ','Khăn lam'],waist:['Không','Thắt lưng'],shoulder:['Không','Tinh thể'],front:['Không','Mặt trăng'],hand:['Không','Đũa sao'],
 eyes:['Đen','Xanh biển','Tím'],lips:['Tự nhiên','Hồng','Nâu'],lash:['Không','Mi cong'],brow:['Không','Chân mày'],
 aura:['Không','Quỹ đạo','Tinh tú']
}
const segments={trunk:'Thân',rightArm:'Tay phải',leftArm:'Tay trái',rightLeg:'Chân phải',leftLeg:'Chân trái'}
for(const k in segments)gear[k]=['Theo toàn thân','Chuẩn','Gọn','Thể thao']
Object.assign(variants,gear)
variants.gesture.push('Đi bộ','Chạy','Nhảy','Rơi','Leo trèo','Bơi','Xuất hiện')
function gearCode(uid,values){return Object.keys(gear).concat('gesture').map(k=>values?values[k]:pickValue(k,uid)).join(',')}
function decodeGear(code){const nums=code.split(',');return Object.fromEntries(Object.keys(gear).concat('gesture').map((k,i)=>[k,+nums[i]||0]))}
const groups={
 skin:{shape:'Toàn thân',hair:'Tóc',head:'Đầu',skin:'Da'},
 shirt:{shirt:'Áo',coat:'Áo khoác',pants:'Quần',shoe:'Giày',classic:'Áo cổ điển',denim:'Quần cổ điển'},
 hat:{hat:'Đầu',glasses:'Mặt',neck:'Cổ',wings:'Phía sau',waist:'Eo',shoulder:'Vai',front:'Phía trước',hand:'Trang bị'},
 gesture:{gesture:'Chuyển động',aura:'Hiệu ứng'},pose:{pose:'Biểu cảm'},scene:{scene:'Hình nền'},
 face:{face:'Diện mạo',eyes:'Mắt',lips:'Môi',lash:'Lông mi',brow:'Lông mày'}
}
const partTitle=Object.assign({},...Object.values(groups),segments)
const cropFor=k=>['hair','head','hat','glasses',...Object.keys(groups.face)].includes(k)?'face':
 ['coat','shirt','classic','neck','front','trunk','shoulder','waist'].includes(k)?'chest':k==='shoe'?'feet':k==='denim'||k==='pants'||k.endsWith('Leg')?'legs':'body'
const snapshotLook=()=>Object.fromEntries(Object.keys(variants).map(k=>[k,pickValue(k)]))
const closetKey=k=>'nx.'+k+'.'+activeUID
function savedArray(k){try{const a=JSON.parse(read(closetKey(k)));if(Array.isArray(a))return a}catch{}return []}
function collection(){
 return savedArray('outfits').filter(o=>o&&typeof o==='object').slice(0,8).map((o,i)=>({
  ...Object.fromEntries(Object.keys(variants).map(k=>[k,Number.isInteger(o[k])&&variants[k][o[k]]?o[k]:0])),
  name:String(o.name||'Bộ '+(i+1)).slice(0,28)
 }))
}
let area='all',undoLooks=[],redoLooks=[],lastOwner
function thumbnail(values,crop){
 return '<span class="avatar sample" data-portrait="'+appearance(activeUID,values)+'" data-extra="'+gearCode(activeUID,values)+'" data-crop="'+crop+'" data-pose="'+values.pose+'">'+glyph('shirt')+'</span>'
}
function worn(u){
 return '<div class="wear">'+['shirt','pants','hat','pose'].map(k=>btn('avatar',glyph(partIcons[k])+'<span>'+variants[k][pickValue(k,u.uid)]+'</span>')).join('')+'</div>'
}
function stage(u){
 return heroModel(u,'<div class="wardRail"><button data-jump="outfits" aria-label="Bộ đã lưu">'+glyph('bag')+'</button><button data-jump="pose" aria-label="Biểu cảm">'+glyph('user')+'</button></div><div class="history"><button id="undoLook" aria-label="Hoàn tác" '+(!undoLooks.length?'disabled':'')+'>'+glyph('undo')+'</button><button id="redoLook" aria-label="Làm lại" '+(!redoLooks.length?'disabled':'')+'>'+glyph('undo')+'</button></div>'+btn('dock-expand',glyph('expand')+'<span class="sr">Toàn màn hình</span>','tool'),pickValue('pose'))
}
function wardrobe(u,tool){
 if(lastOwner!==u.uid){lastOwner=u.uid;undoLooks=[];redoLooks=[]}
 area=page==='inventory'?'all':'outfits'
 return '<div class="mast">'+tool('menu','Menu')+'<div class="wardModes">'+['inventory','avatar'].map((p,i)=>btn(p,['Kho đồ','Tùy chỉnh'][i],page===p?'current':'')).join('')+'</div><button class="tool" id="findGear" aria-label="Tìm vật phẩm">'+glyph('search')+'</button></div><div id="stage">'+stage(u)+'</div><section class="closet"><button id="grip" aria-label="Thay đổi chiều cao kho đồ"><span class="handle"></span></button><div class="rack"><nav id="categories">'+Object.entries(wardrobeTabs).map(([k,v])=>'<button data-tab="'+k+'">'+v+'</button>').join('')+'</nav><button id="sortGear" aria-label="Bộ lọc">'+glyph('sliders')+'</button></div><div id="parts"></div><div id="shelf"></div></section>'
}
function setupWardrobe(){
 const tabs=$('categories'),container=$('stage'),items=$('shelf'),parts=$('parts'),grip=$('grip'),panel=grip.parentElement
 let sub='',filter='all',query='',favorites=new Set(savedArray('favorites')),touch,level=1
 function size(i){level=i;panel.style.setProperty('--height',[11,43,64][i]+'dvh')}
 grip.onpointerdown=e=>{touch={y:e.clientY,h:panel.offsetHeight};grip.setPointerCapture(e.pointerId);panel.classList.add('drag')}
 grip.onpointermove=e=>{if(touch)panel.style.setProperty('--height',Math.min(64,Math.max(11,100*(touch.h+touch.y-e.clientY)/innerHeight))+'dvh')}
 grip.onpointerup=grip.onpointercancel=e=>{
  if(!touch)return
  const delta=touch.y-e.clientY;touch=null;panel.classList.remove('drag')
  size(Math.abs(delta)<6?(level+1)%3:Math.abs(delta)>innerHeight*.39?(delta>0?2:0):Math.max(0,Math.min(2,level+Math.sign(delta))))
 }
 grip.onclick=e=>{if(!e.detail)size((level+1)%3)}
 function zoom(k){
  $('studio').dataset.zoom=cropFor(k)
  window.dispatchEvent(new Event('resize'))
 }
 function tile(k,i,o){
  const id=k+':'+i,name=area==='outfits'?partTitle[k]:variants[k][i],on=o[k]===i
  const sample={...o,[k]:i}
  if(k==='gesture')sample.pose=0
  if(k==='shirt')sample.coat=0
  if(k==='eyes'){sample.hat=0;sample.glasses=0}
  if(k==='glasses'&&i&&o.hat===1)sample.hat=0
  const photo=k==='scene'?'<span class="sample scene'+i+'"></span>':thumbnail(sample,cropFor(k))
  return '<div class="tile"><button data-item="'+id+'" aria-pressed="'+on+'">'+photo+'<span>'+name+'</span></button><button class="details" data-detail="'+id+'" aria-label="Chi tiết '+name+'">'+(on?'Chi tiết':favorites.has(id)?glyph('star'):'•••')+'</button></div>'
 }
 function refresh(reset=false){
  const top=reset?0:items.scrollTop,o=snapshotLook()
  $('sortGear').classList.toggle('lit',filter!=='all')
  let html=query?'<button class="chip" data-clear>Tìm “'+esc(query)+'” ×</button>':''
  if(area==='outfits'){
   html+='<button class="wide" data-save>Lưu diện mạo hiện tại</button><div class="wardGrid">'+collection().map((v,i)=>'<div class="tile"><button data-wear="'+i+'">'+thumbnail(v,'body')+'<span>'+esc(v.name)+'</span></button><button class="details" data-edit="'+i+'" aria-label="Sửa bộ">•••</button></div>').join('')+'</div>'
   html+='<h2>Đang mặc</h2><div class="wardGrid">'+Object.keys(partTitle).filter(k=>o[k]||['shirt','pants','skin','shape'].includes(k)).map(k=>tile(k,o[k],o)).join('')+'</div>'
  }else{
   if(area==='skin'&&(sub==='shape'||segments[sub]))html+='<button class="chip" data-segment>Bộ phận · '+partTitle[sub]+' ▾</button>'
   let found=false
   for(const k of area==='all'?Object.keys(partTitle):[sub]){
    const content=variants[k].map((name,i)=>{
     if(filter==='worn'&&o[k]!==i||filter==='fav'&&!favorites.has(k+':'+i))return ''
     if(query&&!(name+' '+partTitle[k]).toLowerCase().includes(query.toLowerCase()))return ''
     return tile(k,i,o)
    }).join('')
    if(content){found=true;html+=(area==='all'?'<h2>'+partTitle[k]+'</h2>':'')+'<div class="wardGrid">'+content+'</div>'}
   }
   if(!found)html+='<p>Không có vật phẩm phù hợp.</p><button class="wide" data-clear>Xem tất cả</button>'
  }
  items.innerHTML=html;items.scrollTop=top
 }
 function selectTab(a,k=Object.keys(groups[a]||{})[0]||''){
  area=a;sub=k
  for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.tab===area)
  const b=tabs.querySelector('[aria-pressed=true]')
  tabs.scrollLeft=b.offsetLeft-(tabs.clientWidth-b.offsetWidth)/2
  parts.innerHTML=Object.entries(groups[a]||{}).map(([key,v])=>'<button class="chip" data-sub="'+key+'" aria-pressed="'+(key===k||key==='shape'&&!!segments[k])+'">'+v+'</button>').join('')
  const selected=parts.querySelector('[aria-pressed=true]')
  if(selected)parts.scrollLeft=selected.offsetLeft-(parts.clientWidth-selected.offsetWidth)/2
  refresh(true);zoom(k)
 }
 function apply(values,record=true){
  if(record){undoLooks.push(snapshotLook());if(undoLooks.length>30)undoLooks.shift();redoLooks=[]}
  for(const [k,v] of Object.entries(values))if(variants[k]?.[v])write(closetKey(k),String(v))
  container.innerHTML=stage(person(active));refresh()
  const avatar=screenEl.querySelector('.dock button:last-child .avatar')
  if(avatar)avatar.outerHTML=portrait(activeUID)
  zoom(Object.keys(values).length===1?Object.keys(values)[0]:sub)
 }
 container.onclick=e=>{
  const jump=e.target.closest('[data-jump]')?.dataset.jump
  if(jump){query='';filter='all';size(1);return selectTab(jump)}
  const id=e.target.closest('button')?.id
  if(id==='undoLook'&&undoLooks.length){redoLooks.push(snapshotLook());apply(undoLooks.pop(),false)}
  if(id==='redoLook'&&redoLooks.length){undoLooks.push(snapshotLook());apply(redoLooks.pop(),false)}
 }
 tabs.onclick=e=>{const b=e.target.closest('[data-tab]');if(b){query='';if(!level)size(1);selectTab(b.dataset.tab)}}
 parts.onclick=e=>{const b=e.target.closest('[data-sub]');if(b)selectTab(area,b.dataset.sub)}
 function choose(title,options,key,done){
  modal('<h2>'+title+'</h2><div id="wardChoices">'+Object.entries(options).map(([k,v])=>'<button value="'+k+'" aria-pressed="'+(key===k)+'">'+v+'</button>').join('')+'</div><button id="wardOK">Áp dụng</button>')
  $('wardChoices').onclick=e=>{if(e.target.tagName==='BUTTON'){key=e.target.value;for(const b of $('wardChoices').children)b.setAttribute('aria-pressed',b.value===key)}}
  $('wardOK').onclick=()=>{sheet.close();done(key)}
 }
 $('sortGear').onclick=()=>choose('Bộ lọc',{all:'Tất cả',worn:'Đang mặc',fav:'Yêu thích'},filter,x=>{filter=x;if(area==='outfits')selectTab('all');else refresh(true);size(1)})
 function ask(title,value,done,remove){
  modal('<h2>'+title+'</h2><form id="wardForm"><input maxlength="28" required value="'+esc(value)+'" placeholder="'+title+'"><button>'+(remove?'Lưu thay đổi':title)+'</button></form>'+(remove?'<button id="removeSet">Xóa bộ</button>':''))
  const f=$('wardForm'),field=f.querySelector('input');field.focus()
  f.onsubmit=e=>{e.preventDefault();if(!field.value.trim())return;sheet.close();done(field.value.trim())}
  if(remove)$('removeSet').onclick=()=>{modal('<h2>Xóa bộ này?</h2><button id="confirmSet">Xóa bộ</button>');$('confirmSet').onclick=()=>{sheet.close();remove()}}
 }
 $('findGear').onclick=()=>ask('Tìm vật phẩm',query,v=>{query=v;filter='all';selectTab('all');size(1)})
 items.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  const d=b.dataset
  if('clear'in d){query='';filter='all';return refresh(true)}
  if('segment'in d)return choose('Chọn bộ phận',{shape:'Toàn thân',...segments},sub,k=>selectTab('skin',k))
  if(d.item||d.detail){
   const id=d.item||d.detail,[k,n]=id.split(':'),i=+n
   const equip=()=>{const change={[k]:i}
    if(k==='glasses'&&i&&pickValue('hat')===1)change.hat=0
    if(k==='hat'&&i===1)change.glasses=0
    if(k==='gesture')change.pose=0
    if(k==='pose'&&i)change.gesture=0
    if(k==='shape')for(const s in segments)change[s]=0
    apply(change);zoom(k)
   }
   if(d.item&&pickValue(k)!==i)return equip()
   modal('<h2>'+variants[k][i]+'</h2><p>'+partTitle[k]+'</p><div class="gearDetail">'+(k==='scene'?'<span class="sample scene'+i+'"></span>':thumbnail({...snapshotLook(),[k]:i},cropFor(k)))+'</div><button id="tryGear">'+(i&&pickValue(k)===i?'Tháo / đặt lại':'Áp dụng')+'</button><button id="favGear">'+(favorites.has(id)?'Bỏ yêu thích':'Thêm vào yêu thích')+'</button>')
   $('tryGear').onclick=()=>{sheet.close();if(i&&pickValue(k)===i)apply({[k]:0});else equip()}
   $('favGear').onclick=()=>{favorites.has(id)?favorites.delete(id):favorites.add(id);write(closetKey('favorites'),JSON.stringify([...favorites]));sheet.close();refresh()}
   return
  }
  const sets=collection(),save=()=>{write(closetKey('outfits'),JSON.stringify(sets));refresh()}
  if('wear'in d)return apply(sets[d.wear])
  if('edit'in d)return ask('Tên bộ',sets[d.edit].name,name=>{sets[d.edit].name=name;save()},()=>{sets.splice(+d.edit,1);save()})
  if('save'in d){
   if(sets.length>=8)return notice('Bạn đã lưu 8 bộ. Hãy xóa một bộ để lưu thêm.')
   ask('Lưu bộ','',name=>{sets.push({...snapshotLook(),name});save()})
  }
 }
 selectTab(area)
}
