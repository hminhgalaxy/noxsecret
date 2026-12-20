function appearance(uid,values){
 let h=2166136261
 for(const c of String(uid))h=Math.imul(h^c.charCodeAt(0),16777619)
 const shirt=values?values.shirt:typeof read==='function'?Number(read('nx.shirt.'+uid)):0
 const part=k=>values?values[k]:typeof pickValue==='function'?pickValue(k,uid):0
 const variant=(Number.isInteger(shirt)&&shirt>0&&shirt<8?shirt:0)+8*part('skin')+64*part('hat')+256*part('face')+1024*part('pants')+4096*(part('gesture')%4)+16384*part('wings')+65536*part('shape')
 return (h>>>0)+variant*4294967296
}
function palette(look){
 const code=Math.floor(look/4294967296),variant=code%8;look=look>>>0
 return {
  jersey:variant>=6,wings:(code>>14)&3,shape:(code>>16)&3,hat:(code>>6)&3,face:(code>>8)&3,gesture:(code>>12)&3,
  skin:[0,0xffdfbd,0xeaa46b,0x8b513a,0xbc7852][(code>>3)&7]||[0xffca94,0xf0ad76,0xffd3a6,0xe8a16b,0xfbc18a][look%5],
  orange:[0,0x8944ef,0x1687e6,0x11afa2,0xef496f,0x272337,0x126548,0x2560bd][variant]||[0xff740d,0xf86a18,0xff821a,0xff6812][(look>>>4)%4],
  shorts:[0,0x242437,0xf0eefc,0x3947ac][(code>>10)&3]||[0x707787,0x605b77,0x496674,0x545f7c][(look>>>7)%4],
  hue:190+((look>>>10)%95),turn:((look>>>18)%2?1:-1)*(.17+((look>>>16)%9)*.016)
 }
}
function portrait(uid){
 const look=appearance(uid),c=palette(look)
 return '<span class="avatar" data-extra="'+(typeof gearCode==="function"?gearCode(uid):"")+'" data-portrait="'+look+'" style="--h:'+c.hue+'">'+silhouette(uid,true)+'</span>'
}
function silhouette(uid,crop=false){
 const c=palette(appearance(uid)),skin='#'+c.skin.toString(16),top='#'+c.orange.toString(16).padStart(6,'0')
 return `<svg class="standin" aria-hidden="true" viewBox="${crop?'20 0 160 160':'0 0 200 300'}">
 <g fill="${skin}"><rect x="65" y="13" width="70" height="73" rx="16"/>
 <rect x="4" y="86" width="44" height="108" rx="5" transform="rotate(4 26 140)"/>
 <rect x="152" y="86" width="44" height="108" rx="5" transform="rotate(-4 174 140)"/>
 <rect x="49" y="190" width="48" height="98" rx="4"/><rect x="103" y="190" width="48" height="98" rx="4"/></g>
 <g fill="#19161b"><ellipse cx="91" cy="40" rx="3" ry="6"/><ellipse cx="109" cy="40" rx="3" ry="6"/></g>
 <path d="M85 58Q100 81 115 58" fill="none" stroke="#19161b" stroke-width="3" stroke-linecap="round"/>
 <rect x="49" y="83" width="102" height="124" rx="3" fill="${top}"/><path d="M49 176H151V195H49Z" fill="#626978"/></svg>`
}
;(()=>{
 let assets,viewer,scheduled=false
 function update(){
  scheduled=false
  const root=document.querySelector('dialog[open] #previewModel')||document.getElementById('studio')
  const portraits=document.querySelectorAll('.avatar[data-portrait]:not([data-painted])')
  if(!root&&!portraits.length){viewer?.pause();return}
  if(!viewer){
   if(!assets)assets=loadScript('/js/three.js').then(()=>loadScript('/js/avatar.js')).then(()=>{
    viewer=createViewer(T);update()
   }).catch(()=>{assets=null})
   return
  }
  if(!root)viewer.pause()
  let count=0
  for(const node of portraits){
   if(node.dataset.crop&&node.closest('#shelf')){
    const r=node.getBoundingClientRect(),box=node.closest('#shelf').getBoundingClientRect()
    if(r.top>box.bottom+100||r.bottom<box.top-100)continue
   }
   if(node.dataset.crop&&count++>=3){schedule();break}
   viewer.paint(node)
  }
  if(root)viewer.open(root,portraits.length)
 }
 function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(update)}}
 document.addEventListener('scroll',e=>{if(e.target.id==='shelf')schedule()},true)
 addEventListener('resize',schedule)
 document.getElementById('sheet').addEventListener('close',schedule)
 const observer=new MutationObserver(schedule)
 for(const id of ['screen','sheet'])observer.observe(document.getElementById(id),{childList:true,subtree:true})
 function createViewer(T){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
  const canvas=renderer.domElement,scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,80)
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  scene.add(new T.HemisphereLight(0xfff6f1,0x919bcc,1.58))
  function lamp(color,power,x,y,z){
   const light=new T.DirectionalLight(color,power)
   light.position.set(x,y,z);scene.add(light)
  }
  lamp(0xffeee1,1.89,-4,7,5);lamp(0xa5d7ff,2.9,3,5,-4);lamp(0x9fb2ff,.53,5,1,3)
  let root,model,look,extra,frame=0,turn=0,goal=0,lean=0,grab,last=0,clock=0
  const images=new Map()
  function select(id,code=''){
   if(id===look&&code===extra)return
   if(model){
    scene.remove(model.player)
    model.player.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
   }
   look=id;extra=code;model=makeCharacter(T,scene,id,decodeGear(code))
  }
  function lens(w,h,span,center){
   const half=span/2
   Object.assign(camera,{left:-half*w/h,right:half*w/h,top:half,bottom:-half})
   camera.position.set(0,center+.56,14);camera.lookAt(0,center,0)
   camera.updateProjectionMatrix()
  }
  function paint(node){
   const id=Number(node.dataset.portrait)
   const code=node.dataset.extra||'',crop=node.dataset.crop||'portrait',key=[id,code,crop,node.dataset.pose].join('/')
   if(!images.has(key)){
    select(id,code);renderer.setSize(160,160,false)
    const specs={portrait:[2.23,4.48],face:[2.15,4.57],chest:[3.72,3.07],legs:[3.1,1.31],feet:[2.45,.87],body:[palette(id).wings?8.5:6.4,2.69]}
    lens(160,160,...specs[crop])
    model.pose(.45,palette(id).turn,0,Number(node.dataset.pose)||0);renderer.render(scene,camera)
    if(images.size>=96)images.delete(images.keys().next().value)
    images.set(key,canvas.toDataURL('image/png'))
   }
   const img=new Image();img.alt='';img.src=images.get(key)
   node.dataset.painted='1';node.replaceChildren(img)
  }
  function resize(){
   if(!root)return
   const w=root.clientWidth,h=root.clientHeight
   if(!w||!h)return
   const scale=Math.min(2,devicePixelRatio||1,1800/Math.max(w,h))
   renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
   if(root.dataset.zoom==='face')lens(w,h,Math.max(2.6,2.6*h/w),4.46)
   else if(root.dataset.zoom==='chest')lens(w,h,Math.max(3.35,4.5*h/w),3.13)
   else if(root.dataset.zoom==='feet')lens(w,h,Math.max(2.65,3.2*h/w),.96)
   else if(root.dataset.zoom==='legs')lens(w,h,Math.max(3.6,3.3*h/w),1.52)
   else lens(w,h,Math.max(7.75,(palette(look).wings?8.6:5.85)*h/w),2.65)
   draw()
  }
  function draw(){
   model.pose(clock,turn,lean,Number(root.dataset.pose)||0);renderer.render(scene,camera)
  }
  function tick(now){
   frame=0
   if(!root?.isConnected||!root.clientWidth||document.hidden||root.classList.contains('flat'))return
   const dt=Math.min(.05,(now-last)/1000)
   last=now
   const slow=reduce.matches||document.body.classList.contains("calm")
   if(!slow)clock+=dt
   turn+=(goal-turn)*(1-Math.exp(-19*dt))
   if(!grab)lean*=Math.exp(-6*dt)
   draw()
   if(!slow||Math.abs(turn-goal)>.001||Math.abs(lean)>.001)start()
  }
  function start(){if(!frame&&root&&!document.hidden)frame=requestAnimationFrame(tick)}
  function pause(){
   root?.classList.remove('painted');observer.disconnect();cancelAnimationFrame(frame);frame=0;grab=null;root=null;canvas.remove()
  }
  const observer=window.ResizeObserver?new ResizeObserver(()=>{resize();start()}):{observe(){},disconnect(){}}
  function open(el,refresh){
   if(el===root&&look===Number(el.dataset.look)&&extra===(el.dataset.extra||'')){if(refresh)resize();return}
   const keep=root?.id==='studio'&&el.id==='studio';pause();root=el;select(Number(el.dataset.look),el.dataset.extra)
   if(!keep){goal=turn=palette(look).turn;lean=0;clock=.45}
   el.append(canvas);observer.observe(el);resize();el.classList.add('painted');start()
  }
  canvas.onpointerdown=e=>{
   if(grab)return
   canvas.setPointerCapture(e.pointerId);grab={id:e.pointerId,x:e.clientX,y:e.clientY,turn:goal}
  }
  canvas.onpointermove=e=>{
   if(e.pointerId!==grab?.id)return
   goal=grab.turn+(e.clientX-grab.x)*.012
   lean=Math.max(-.18,Math.min(.18,(e.clientY-grab.y)*.002))
   start()
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
   if(e.pointerId===grab?.id){grab=null;start()}
  }
  addEventListener('resize',()=>{resize();start()})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)start()})
  canvas.addEventListener('webglcontextlost',()=>root?.classList.remove('painted'))
  canvas.addEventListener('webglcontextrestored',()=>{resize();root?.classList.add('painted');start()})
  return {open,pause,paint}
 }
})()
