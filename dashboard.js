const dockIcons={
 menu:'M3 6h18M3 12h18M3 18h18',
 search:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 switch:'M12 1.7 21 7v10l-9 5.3L3 17V7zM8 14V9l4-2.3L16 9v5l-4 2.4z',
 bell:'M5.5 10a6.5 6.5 0 0 1 13 0c0 4 2.3 5.1 2.3 7H3.2c0-1.9 2.3-3 2.3-7ZM10 20a2.4 2.4 0 0 0 4 0M12 2v1',
 add:'M10 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M3 20v-1a6 5 0 0 1 9-4M18 13v8M14 17h8',
 home:'M2 11 12 3l10 8h-2v10h-6v-6h-4v6H4V11z',
 chat:'M3 4h18v13h-6l-3 4-3-4H3zM8 9h8M8 12h5',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 cup:'M7 3h10v7a5 5 0 0 1-10 0zM7 5H3q0 7 5 7M17 5h4q0 7-5 7M12 15v5M7 21h10'
}
function glyph(id){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(id==='home'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+dockIcons[id]+'"/></svg>'
}
function dashboard(u){
 const tool=(id,label)=>btn('dock-'+id,glyph(id)+'<span class="sr">'+label+'</span>','tool')
 const people=list().map(i=>{
  const p=person(i)
  return btn(i===active?'profile':'pick:'+i,portrait(p.uid)+'<span>'+esc(p.name)+'</span>','bubble'+(i===active?' mine':''))
 }).join('')
 const add=btn(free()===undefined?'manage':'login','<span class="plus">'+glyph('add')+'</span><span>'+(free()===undefined?'Quản lý':'Thêm TK')+'</span>','bubble')
 return `<div class="lobby">
 <div class="mast">${tool('menu','Menu')}<strong><img src="/orbit.svg" alt="N">OXERAS</strong>${tool('search','Tìm tài khoản')}${tool('switch','Chuyển tài khoản')}${tool('bell','Thông báo')}</div>
 <div class="subnav">${btn('dock-feed','Dành cho bạn')}${btn('dock-rank','Bảng xếp hạng')}</div>
 <div class="feed">
 <nav class="people" aria-label="Tài khoản trên thiết bị">${add+people}</nav>
 <h1>Nhân vật của bạn</h1>
 <div class="showcase">
 <div id="studio" data-look="${appearance(u.uid)}" aria-label="Nhân vật Noxeras" role="img">${silhouette(u.uid)}</div>
 ${tool('expand','Toàn màn hình')}
 </div>
 </div>
 <div class="ranking">${glyph('cup')}<h2>Bảng xếp hạng</h2><p>Chưa có dữ liệu xếp hạng.</p></div>
 <nav class="dock">${btn('dock-feed',glyph('home')+'Trang chủ')}<a href="/support">${glyph('chat')}Hỗ trợ</a>${btn('profile',portrait(u.uid)+'Tôi')}</nav>
 </div>`
}
function dockAction(action){
 const root=screenEl.querySelector('.lobby')
 if(!root)return
 switch(action){
  case 'dock-menu':return modal('<h2>Noxeras</h2>'+account(active)+btn('profile','Hồ sơ')+btn('switch','Chuyển đổi tài khoản')+btn('settings','Cài đặt')+'<a href="/support">Noxeras Support</a>'+btn('exit:'+active,'Đăng xuất'))
  case 'dock-switch':return actionFor('switch')
  case 'dock-bell':return modal('<h2>Thông báo</h2><p>Bạn chưa có thông báo mới.</p>')
  case 'dock-search':{
   modal('<h2>Tìm tài khoản</h2><input id="findUser" aria-label="Tìm tài khoản trên thiết bị" placeholder="Tên tài khoản trên thiết bị"><article id="matches"></article>')
   const field=$('findUser')
   field.oninput=()=>$('matches').innerHTML=list().filter(i=>person(i).name.toLowerCase().includes(field.value.trim().toLowerCase())).map(i=>account(i)).join('')||'<p>Không tìm thấy tài khoản.</p>'
   field.oninput();field.focus();return
  }
  case 'dock-expand':{
   const expanded=root.classList.toggle('expanded')
   root.querySelector('.showcase .sr').textContent=expanded?'Thu nhỏ':'Toàn màn hình'
   return
  }
  case 'dock-feed':case 'dock-rank':
   root.classList.toggle('rank',action==='dock-rank')
   root.querySelector('.feed').scrollTop=0
 }
}
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!sheet.open&&screenEl.querySelector('.expanded'))dockAction('dock-expand')
})
