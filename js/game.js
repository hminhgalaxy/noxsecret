let last=performance.now(),vy=0,time=0,foot=0
const held=(a,b)=>Number(keys.has(a)||keys.has(b))
const jumpSpeed=29,gravity=96,jumpHeight=jumpSpeed**2/(2*gravity)
function frame(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;if(atlas.open){requestAnimationFrame(frame);return}time+=dt
 const p=player.position
 const a=mx+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
 const b=mz+held('KeyS','ArrowDown')-held('KeyW','ArrowUp')
 const len=Math.hypot(a,b),speed=Math.min(1,len)*(held('ShiftLeft','ShiftRight')?6:16)
 if(len>.001){
  const dx=(a*cos(yaw)+b*sin(yaw))/len,dz=(b*cos(yaw)-a*sin(yaw))/len
  moveTo(p.x+dx*speed*dt,p.z+dz*speed*dt)
  const delta=Math.atan2(dx,dz)-player.rotation.y
  player.rotation.y+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-21*dt))
  if(dance)setDance(false)
  if(grounded && (foot+=speed*dt)>3.8){tone(104);foot=0}
 }
 if((jump>0||holdingJump())&&grounded){grounded=false;vy=jumpSpeed;jump=0;setDance(false);tone(315)}
 jump=Math.max(0,jump-dt)
 const floor=floorAt(p.x,p.z,p.y)
 p.y+=vy*dt-gravity*dt*dt/2;vy-=gravity*dt
 grounded=p.y<=floor&&vy<=0
 if(grounded){if(vy<-10)tone(74);standingY=p.y=floor;vy=0}
 quest(dt,time)
 pose(dt,time,speed,grounded?0:Math.max(.02,p.y-standingY),vy,dance)
 const target=2.85+Math.max(-3,standingY+(p.y-standingY)*.84)
 const angle=Math.max(pitch,Math.asin(clamp((.18-target)/distance,-1,1)))
 const radius=distance*cos(angle)
 camera.position.set(p.x+radius*sin(yaw),target+distance*sin(angle),p.z+radius*cos(yaw))
 camera.lookAt(p.x,target,p.z);sky.position.copy(camera.position)
 sun.target.position.copy(p);sun.position.set(p.x+13,p.y+22,p.z-11)
 renderer.render(scene,camera)
 requestAnimationFrame(frame)
}
destination(checkpoint)
notify("Theo la bàn để tìm tinh thể · Chạm để mở bản đồ",4)
requestAnimationFrame(frame)
