let last=performance.now(),vy=0,time=0,foot=0
const held=(a,b)=>Number(keys.has(a)||keys.has(b))
const jumpSpeed=29,gravity=96,jumpHeight=jumpSpeed**2/(2*gravity)
function frame(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;time+=dt
 const p=player.position
 const a=mx+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
 const b=mz+held('KeyS','ArrowDown')-held('KeyW','ArrowUp')
 const len=Math.hypot(a,b),speed=Math.min(1,len)*(held('ShiftLeft','ShiftRight')?6:16)
 if(len>.001){
  const dx=(a*cos(yaw)+b*sin(yaw))/len,dz=(b*cos(yaw)-a*sin(yaw))/len
  const limit=size/2-1
  p.x=clamp(p.x+dx*speed*dt,-limit,limit)
  p.z=clamp(p.z+dz*speed*dt,-limit,limit)
  const delta=Math.atan2(dx,dz)-player.rotation.y
  player.rotation.y+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-21*dt))
  if(dance)setDance(false)
  if(!p.y && (foot+=speed*dt)>3.8){tone(104);foot=0}
 }
 if((jump>0||holdingJump())&&p.y===0){vy=jumpSpeed;jump=0;setDance(false);tone(315)}
 jump=Math.max(0,jump-dt)
 p.y+=vy*dt-gravity*dt*dt/2;vy-=gravity*dt
 if(p.y<=0){if(vy<-10)tone(74);p.y=vy=0}
 pose(dt,time,speed,p.y,vy,dance)
 const target=2.85+p.y*.84
 const angle=Math.max(pitch,Math.asin(clamp((.18-target)/distance,-1,1)))
 const radius=distance*cos(angle)
 camera.position.set(p.x+radius*sin(yaw),target+distance*sin(angle),p.z+radius*cos(yaw))
 camera.lookAt(p.x,target,p.z);sky.position.copy(camera.position)
 sun.target.position.copy(p);sun.position.set(p.x+6,p.y+10,p.z-5)
 renderer.render(scene,camera)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
