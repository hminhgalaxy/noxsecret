const dockIcons={
 menu:'M3 6h18M3 12h18M3 18h18',
 search:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 pen:'M14 5l5 5M4 20l5-1L22 6l-5-5L4 14zM10 4H2v18h18v-9',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 gear:'M10 3l1-2h2l1 2 4 2 2-.3 2 4-2 2v2l2 2-2 4-2-.3-4 2-1 2h-2l-1-2-4-2-2 .3-2-4 2-2v-2L2 9l2-4 2 .3zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 shirt:'M8 3 1 7l3 5 3-2v11h10V10l3 2 3-5-7-4a4 4 0 0 1-8 0z',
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
 if(!['home','chat','search','friends'].includes(page))return hubPage(u,tool)
 if(['chat','search','friends'].includes(page))return socialPage(u,tool)
 const add=btn('friends','<span class="plus">'+glyph('add')+'</span><span>Thêm bạn</span>','bubble')
 return `<div class="lobby">
 <div class="mast">${tool('menu','Menu')}${btn('avatar','<strong><img src="/orbit.svg" alt="N">OXERAS</strong>','wordmark')}${tool('search','Tìm bạn')}${tool('bell','Thông báo')}</div>
 <div class="subnav">${btn('dock-feed','Dành cho bạn')}${btn('dock-rank','Bảng xếp hạng')}</div>
 <div class="feed">
 <nav class="people" aria-label="Bạn bè" id="buddies">${add}</nav>
 <div class="identityBar">${btn('nx-quick',portrait(u.uid)+'<span data-own-name>'+userLabel(u)+'</span>'+icon('right'))}${btn('avatar',glyph('shirt')+'Tùy chỉnh')}</div>
 <div class="showcase scene${sceneId(u.uid)}">
 <div id="studio" data-look="${appearance(u.uid)}" data-pose="${pickValue('pose',u.uid)}" aria-label="Nhân vật Noxeras" role="img">${silhouette(u.uid)}</div>
 ${tool('expand','Toàn màn hình')}
 </div>
 </div>
 <div class="ranking">${glyph('cup')}<h2>Bảng xếp hạng</h2><p>Chưa có dữ liệu xếp hạng.</p></div>
 ${bottomBar(u)}
 </div>`
}
function dockAction(action){
 const root=screenEl.querySelector('.lobby')
 if(!root)return
 switch(action){
  case 'dock-menu':return sideMenu()
  case 'dock-search':return page==='chat'?filterInbox():render('search')
  case 'dock-pen':return render('compose')
  case 'dock-switch':return actionFor('switch')
  case 'dock-bell':return render('notifications')
  case 'dock-expand':{
   const expanded=root.classList.toggle('expanded')
   root.querySelector('.showcase .sr').textContent=expanded?'Thu nhỏ':'Toàn màn hình'
   return
  }
  case 'dock-feed':case 'dock-rank':
   if(page!=='home')return render('home')
   root.classList.toggle('rank',action==='dock-rank')
   root.querySelector('.feed').scrollTop=0
 }
}
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!sheet.open&&screenEl.querySelector('.expanded'))dockAction('dock-expand')
})
