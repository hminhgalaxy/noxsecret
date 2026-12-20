let yaw=.36,pitch=.29,distance=12,sensitivity=1,dance=false,sound=false,jump=0
let stick=null,mx=0,mz=0,audio
const keys=new Set(),pointers=new Map(),pad=$('pad'),panel=$('panel')
function tone(freq){
 if(!sound)return
 const o=audio.createOscillator(),v=audio.createGain()
 o.frequency.value=freq;v.gain.value=.065
 v.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.12)
 o.connect(v).connect(audio.destination);o.start();o.stop(audio.currentTime+.13)
}
$('sound').onclick=()=>{
 audio??=new AudioContext();audio.resume();sound=!sound
 $('sound').classList.toggle('on',sound);tone(440)
}
function setDance(v){dance=v;$('dance').classList.toggle('on',v)}
$('dance').onclick=()=>setDance(!dance)
const jumpButton=$('jump')
const jumpTouches=new Set()
function holdingJump(){return jumpTouches.size>0||keys.has('Space')}
function refreshJump(){jumpButton.classList.toggle('pressed',holdingJump())}
function requestJump(){jump=.15;refreshJump()}
jumpButton.onpointerdown=e=>{
 if(e.button!==0)return
 e.preventDefault()
 jumpButton.setPointerCapture(e.pointerId)
 jumpTouches.add(e.pointerId)
 requestJump()
}
function releaseJump(e){
 if(!jumpTouches.delete(e.pointerId))return
 if(e.type!=='pointerup'&&!holdingJump())jump=0
 refreshJump()
}
jumpButton.onpointerup=jumpButton.onpointercancel=jumpButton.onlostpointercapture=releaseJump
jumpButton.oncontextmenu=e=>e.preventDefault()
jumpButton.onclick=e=>{if(e.detail===0&&!e.pointerType)requestJump()}
$('center').onclick=()=>{yaw=player.rotation.y+PI;pitch=.29;distance=12}
$('home').onclick=()=>{player.position.set(0,0,0);vy=0;player.rotation.y=0;yaw=.36;pitch=.29;distance=12;setDance(false)}
const tools=$('tools')
$('pause').onclick=()=>{
 panel.hidden=!panel.hidden
 if(panel.hidden)return
 panel.replaceChildren(tools)
 tools.hidden=false
}
$('menu').textContent='Rời sân'
$('menu').onclick=()=>{if(parent!==window)parent.postMessage('leave',location.origin);else location.replace('/')}
$('home').textContent='Về giữa sân'
$('center').textContent='Đặt lại góc nhìn'
$('dance').textContent='Nhảy múa'
$('sound').textContent='Âm thanh'
$('settings').textContent='Camera'
$('settings').onclick=()=>{
 let box=$('cameraPrefs')
 if(box){box.hidden=!box.hidden;return}
 tools.insertAdjacentHTML('beforeend','<div id="cameraPrefs"><label>Độ nhạy<input id="sense" type="range" min=".3" max="2" step=".1"></label><label>Khoảng cách<input id="zoom" type="range" min="3" max="80"></label><label>Bóng đổ<input id="shadow" type="checkbox"></label></div>')
 $('sense').value=sensitivity;$('sense').oninput=e=>sensitivity=+e.target.value
 $('zoom').value=distance;$('zoom').oninput=e=>distance=+e.target.value
 $('shadow').checked=renderer.shadowMap.enabled
 $('shadow').onchange=e=>{renderer.shadowMap.enabled=e.target.checked;base.material.needsUpdate=true}
}
let origin,padSize
const thumb=pad.firstElementChild
const dots=Array.from({length:7},()=>{
 const dot=document.createElement('em')
 pad.lastElementChild.appendChild(dot)
 return dot
})
function joystick(p){
 const dx=p.x-origin.x,dy=p.y-origin.y,d=Math.hypot(dx,dy)
 const gain=clamp((d-5)/(padSize*.77-5),0,1)/(d||1)
 mx=dx*gain;mz=dy*gain
 thumb.style.transform='translate3d('+dx+'px,'+dy+'px,0)'
 // Leave a clear space around the thumb. Spread dots out on long drags.
 const reach=Math.max(0,d-padSize*.4)
 const count=clamp(reach/(padSize*.18),0,dots.length)
 dots.forEach(({style},i)=>{
  const t=(i+1)/Math.max(1,count)
  const fraction=t*reach/(d||1)
  const alpha=clamp(count-i,0,1)*(.065+.44*t)*clamp(d/(padSize*.9),0,1)
  style.opacity=alpha
  if(alpha)style.transform='translate3d('+dx*fraction+'px,'+dy*fraction+'px,0)'
 })
}
function span(){
 const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)
}
const canvas=$('world')
canvas.onpointerdown=e=>{
 panel.hidden=true
 const p={x:e.clientX,y:e.clientY}
 canvas.setPointerCapture(e.pointerId)
 if(e.pointerType!=='mouse'&&stick===null&&!pointers.size&&p.x<innerWidth*.44&&p.y>innerHeight*.37){
  stick=e.pointerId;origin=p
  padSize=pad.offsetWidth
  pad.style.left=p.x+'px';pad.style.top=p.y+'px'
  pad.classList.add('active')
  joystick(p)
 }else pointers.set(e.pointerId,p)
}
canvas.onpointermove=e=>{
 const p={x:e.clientX,y:e.clientY}
 if(e.pointerId===stick)return joystick(p)
 const old=pointers.get(e.pointerId);if(!old)return
 let before=pointers.size===2?span():0
 pointers.set(e.pointerId,p)
 if(before)distance=clamp(distance*before/Math.max(1,span()),3,80)
 else{
  yaw-=(p.x-old.x)*.007*sensitivity
  pitch=clamp(pitch+(p.y-old.y)*.006*sensitivity,-.55,1.54)
 }
}
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
 pointers.delete(e.pointerId)
 if(stick===e.pointerId){stick=null;mx=mz=0;pad.classList.remove('active')}
}
canvas.onwheel=e=>{e.preventDefault();distance=clamp(distance*Math.exp(.0015*e.deltaY),3,80)}
onkeydown=e=>{
 keys.add(e.code)
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)requestJump()}
 if(!e.repeat&&e.code==='KeyE')setDance(!dance)
}
onkeyup=e=>{keys.delete(e.code);refreshJump()}
function resetInput(){keys.clear();jumpTouches.clear();jump=0;refreshJump();pointers.clear();canvas.onpointercancel({pointerId:stick})}

addEventListener('blur',resetInput)
addEventListener('pagehide',resetInput)
addEventListener('visibilitychange',()=>{if(document.hidden)resetInput()})
