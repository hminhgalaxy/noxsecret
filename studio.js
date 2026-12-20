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
const collection=()=>{try{
 const items=JSON.parse(read('nx.outfits.'+activeUID))
 return Array.isArray(items)?items.map(o=>({shape:0,wings:0,...o})).filter(o=>o&&Object.keys(variants).every(k=>Number.isInteger(o[k])&&variants[k][o[k]])).slice(0,8):[]
}catch{return []}}
let area='all',undoLooks=[],redoLooks=[],lastOwner
function snapshotLook(){return Object.fromEntries(Object.keys(variants).map(k=>[k,pickValue(k)]))}
function lookTile(key,i,selected){
 const c=shades[key]?.[i]
 return '<button data-part="'+key+'" data-slot="'+i+'" aria-pressed="'+selected+'"><span class="swatch '+(key==='scene'?'scene'+i:'')+'"'+(c?' style="color:'+c+'"':'')+'>'+glyph(partIcons[key])+'</span>'+esc(variants[key][i])+'</button>'
}
function worn(u){
 return '<div class="wear">'+['shirt','pants','hat','pose'].map(k=>btn('avatar',glyph(partIcons[k])+'<span>'+variants[k][pickValue(k,u.uid)]+'</span>')).join('')+'</div>'
}
function wardrobe(u,tool){
 if(lastOwner!==u.uid){lastOwner=u.uid;area='all';undoLooks=[];redoLooks=[]}
 return '<div class="mast">'+tool('menu','Menu')+'<h1>Nhân vật</h1>'+btn('nx-quick',portrait(u.uid),'selfMini')+tool('search','Tìm kiếm')+'</div><div id="stage">'+stage(u)+'</div><section class="closet"><div class="handle"></div><nav id="categories">'+Object.entries(wardrobeTabs).map(([k,v])=>'<button data-tab="'+k+'">'+v+'</button>').join('')+'</nav><div id="shelf">'+shelf()+'</div></section>'
}
function stage(u){
 return heroModel(u,'<div class="history"><button id="undoLook" aria-label="Hoàn tác" '+(!undoLooks.length?'disabled':'')+'>'+glyph('undo')+'</button><button id="redoLook" aria-label="Làm lại" '+(!redoLooks.length?'disabled':'')+'>'+glyph('undo')+'</button></div>'+btn('dock-expand',glyph('expand')+'<span class="sr">Toàn màn hình</span>','tool'),pickValue('pose'))
}
function shelf(){
 if(area==='outfits')return '<h2>Trang phục đã lưu</h2><button id="saveOutfit" class="wide">Lưu diện mạo hiện tại</button>'+collection().map((o,i)=>'<div class="outfit"><button data-wear="'+i+'"><i style="color:'+shades.shirt[o.shirt]+'">'+glyph('shirt')+'</i>Bộ '+(i+1)+' • '+variants.hat[o.hat]+'</button><button aria-label="Xóa bộ '+(i+1)+'" data-delete="'+i+'">'+icon('trash')+'</button></div>').join('')
 const keys=area==='all'?['shirt','hat','wings','pose','scene','skin','shape','pants','gesture','face']:area==='shirt'?['shirt','pants']:area==='skin'?['shape','skin']:area==='hat'?['hat','wings']:[area]
 return keys.map(k=>'<h2>'+({shirt:'Màu áo',pants:'Màu quần',skin:'Màu da',shape:'Dáng người',wings:'Cánh'}[k]||wardrobeTabs[k])+'</h2><div class="swatches">'+variants[k].map((v,i)=>lookTile(k,i,pickValue(k)===i)).join('')+'</div>').join('')
}
function setupWardrobe(){
 const tabs=$('categories'),container=$('stage'),items=$('shelf')
 function focusTab(){
  for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.tab===area)
  const b=tabs.querySelector('[aria-pressed=true]')
  tabs.scrollLeft=b.offsetLeft-(tabs.clientWidth-b.offsetWidth)/2
  $('studio').dataset.zoom=['face','hat'].includes(area)?'face':'body'
  window.dispatchEvent(new Event('resize'))
 }
 function apply(values,record=true){
  if(record){undoLooks.push(snapshotLook());if(undoLooks.length>30)undoLooks.shift();redoLooks=[]}
  for(const [k,v] of Object.entries(values))if(variants[k]?.[v])write('nx.'+k+'.'+activeUID,String(v))
  const top=items.scrollTop
  container.innerHTML=stage(person(active));items.innerHTML=shelf();items.scrollTop=top
  for(const b of screenEl.querySelectorAll('.selfMini,.dock button:last-child'))b.querySelector('.avatar').outerHTML=portrait(activeUID)
  focusTab()
 }
 tabs.onclick=e=>{const b=e.target.closest('[data-tab]');if(!b)return;area=b.dataset.tab;items.innerHTML=shelf();items.scrollTop=0;focusTab()}
 items.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  const d=b.dataset
  if(d.part){apply({[d.part]:Number(d.slot)});$('studio').dataset.zoom=d.part==='hat'||d.part==='face'?'face':d.part==='pants'?'legs':'body';window.dispatchEvent(new Event('resize'));return}
  const looks=collection()
  if(d.wear!==undefined)return apply(looks[Number(d.wear)])
  if(d.delete!==undefined)looks.splice(Number(d.delete),1)
  if(b.id==='saveOutfit'){
   if(looks.length>=8)return modal('<h2>Đã lưu 8 bộ</h2><p>Xóa một bộ để lưu diện mạo mới.</p>')
   looks.push(snapshotLook())
  }
  write('nx.outfits.'+activeUID,JSON.stringify(looks));items.innerHTML=shelf()
 }
 container.onclick=e=>{
  const id=e.target.closest('button')?.id
  if(id==='undoLook'&&undoLooks.length){redoLooks.push(snapshotLook());apply(undoLooks.pop(),false)}
  if(id==='redoLook'&&redoLooks.length){undoLooks.push(snapshotLook());apply(redoLooks.pop(),false)}
 }
 focusTab()
}
