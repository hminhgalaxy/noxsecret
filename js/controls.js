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
function show(kind,html){
 panel.hidden=!panel.hidden&&panel.dataset.mode===kind
 panel.dataset.mode=kind;panel.innerHTML=html
}
$('menu').onclick=()=>show('help','<strong>NOXERAS · Sân tập</strong><br>Kéo bên trái để đi, kéo xa để chạy. Vuốt bên phải để xoay, chụm hai ngón để đổi khoảng cách.<br>WASD · Di chuyển &nbsp; Giữ nút ↑ hoặc Space để nhảy liên tục<br>Shift · Đi chậm &nbsp; E · Nhảy múa<br>N · Về giữa sân &nbsp; ◎ · Nhìn từ sau')
$('settings').onclick=()=>{
 show('settings','<b>Cài đặt</b><label>Độ nhạy<input id="sense" type="range" min=".3" max="2" step=".1"></label><label>Camera<input id="zoom" type="range" min="3" max="80"></label><label>Bóng đổ<input id="shadow" type="checkbox"></label>')
 $('sense').value=sensitivity;$('sense').oninput=e=>sensitivity=+e.target.value
 $('zoom').value=distance;$('zoom').oninput=e=>distance=+e.target.value
 $('shadow').checked=renderer.shadowMap.enabled
 $('shadow').onchange=e=>{renderer.shadowMap.enabled=e.target.checked;base.material.needsUpdate=true}
}
let origin
function joystick(p){
 let a=p.x-origin.x,b=p.y-origin.y,d=Math.hypot(a,b),r=pad.offsetWidth*.87
 let f=clamp((d-5)/(r-5),0,1)/(d||1)
 mx=a*f;mz=b*f
 pad.firstElementChild.style.transform='translate('+a+'px,'+b+'px)'
 pad.lastElementChild.style.width=Math.max(0,d-16)+'px'
 pad.lastElementChild.style.transform='rotate('+Math.atan2(b,a)+'rad)'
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
  pad.style.cssText='opacity:1;left:'+p.x+'px;top:'+p.y+'px;transform:translate(-50%,-50%)'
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
 if(stick===e.pointerId){stick=null;mx=mz=0;pad.style.cssText='';pad.firstElementChild.style.transform='';pad.lastElementChild.style.width='0'}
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
