(()=>{
 const editable=target=>target?.closest?.('textarea,input:not([data-secret]):not([type=password]):not([type=hidden]):not([type=checkbox]):not([type=radio])')
 for(const name of ['copy','cut','dragstart','contextmenu','selectstart']){
  document.addEventListener(name,e=>{
   const el=editable(e.target)
   if(!el || (['copy','cut'].includes(name)&&document.activeElement!==el))e.preventDefault()
  },true)
 }
 // Keep touch scrolling and game controls independent of browser magnification.
 const stopZoom=e=>{if(e.cancelable)e.preventDefault()}
 document.addEventListener('gesturestart',stopZoom,{passive:false})
 document.addEventListener('gesturechange',stopZoom,{passive:false})
 document.addEventListener('touchmove',e=>{if(e.touches.length>1)stopZoom(e)},{passive:false})
 document.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)stopZoom(e)},{passive:false,capture:true})
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['+','=','-','0'].includes(e.key))stopZoom(e)},true)
 const intro=document.getElementById('intro')
 if(!intro)return
 const start=performance.now()
 let done=false
 function launch(){
  if(done)return
  done=true
  setTimeout(()=>{
   intro.classList.add('launch')
   setTimeout(()=>intro.remove(),960)
  },Math.max(0,440-(performance.now()-start)))
 }
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)intro.remove()
 else{
  addEventListener('load',launch,{once:true})
  setTimeout(launch,2100)
 }
})()
