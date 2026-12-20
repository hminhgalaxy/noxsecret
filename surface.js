(()=>{
 const editable=target=>target?.closest?.('textarea,input:not([data-secret]):not([type=password]):not([type=hidden]):not([type=checkbox]):not([type=radio])')
 for(const name of ['copy','cut','dragstart','contextmenu','selectstart']){
  document.addEventListener(name,e=>{
   const el=editable(e.target)
   if(!el || (['copy','cut'].includes(name)&&document.activeElement!==el))e.preventDefault()
  },true)
 }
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
