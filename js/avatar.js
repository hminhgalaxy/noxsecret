// Shared model for the account portraits and the full screen viewer.
window.makeCharacter=function(T,scene,look,g={}){
// Local forward is +Z. Each limb pivots at its upper joint.
function joint(parent,x,y,z){
 const j=new T.Group();j.position.set(x,y,z);parent.add(j);return j
}
function block(parent,w,h,d,x,y,z,color,r=.03){
 const mesh=new T.Mesh(new T.RoundedBoxGeometry(w,h,d,2,r),new T.MeshStandardMaterial({color}))
 mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh
}
const player=joint(scene,0,0,0),hips=joint(player,0,2,0),torso=joint(hips,0,0,0)
const {skin,orange,shorts,hat,face,gesture:baseGesture,jersey,wings,shape}=palette(look)
const gesture=g.gesture??baseGesture
const width=override=>[1,.86,1.08][override?override-1:shape]||1
const jacket=[0,0x24223e,0xeeeaff][g.coat],boot=[0,0x242238,0xf4f5fa,0x985bfd][g.shoe]
const orbit=[]
if(g.aura)for(let j=0;j<10;j++){
 const star=block(player,.095,.16,.095,0,0,0,g.aura===1?0x70f6ff:0xffce6c)
 star.material.emissive.setHex(g.aura===1?0x25849a:0xd88028)
 orbit.push(star)
}
if(jacket)for(const s of [-1,1])block(torso,.71,1.85,1.09,s*.64,1.12,0,jacket,.05)
if(g.neck)block(torso,1.57,.25,1.28,0,1.975,0,g.neck===1?0xf63655:0x2172e5,.11)
if(g.waist){block(hips,2,.22,1.1,0,.27,0,0x252337);block(hips,.31,.22,.08,0,.27,.57,0xffbe35)}
if(g.front)block(torso,.29,.29,.07,.62,1.43,.57,0xffe291).rotation.z=.79
if(g.shoulder)block(torso,.36,.46,.36,-1.29,2.48,0,0x7bf7ff).rotation.z=.74
block(hips,1.88,.38,.95,0,.13,0,shorts)
block(torso,1.94,1.75,1,0,1.12,0,orange)
if(jersey){
 for(const y of [.43,.56])block(torso,1.95,.048,1.015,0,y,0,0xf7f2e4,.012)
 for(const side of [-1,1])block(torso,.58,.09,.03,.254*side,1.86,.514,0xfdfbf6,.012).rotation.z=side*.38
 for(const y of [.95,1.32]){
  for(const side of [-1,1])block(torso,.075,.35,.025,side*.18,y,.514,0xffffff,.012)
 }
 for(const y of [.77,1.135,1.50])block(torso,.42,.07,.025,0,y,.514,0xffffff,.012)
}
if(g.classic===1)for(const y of [.61,.88,1.15,1.42])block(torso,1.95,.09,1.039,0,y,0,0xf6f3ff)
if(g.classic===2)for(const s of [-1,1])block(torso,.63,.115,.032,s*.24,1.74,.55,0xf9f5ff).rotation.z=s*.68
const fans=[]
if(wings)for(const side of [-1,1]){
 const wing=joint(torso,side*.67,1.3,-.67)
 for(let i=0;i<6;i++){
  const length=3.04-i*.27,angle=.68-i*.28
  const feather=block(wing,length,.28,.13,side*Math.cos(angle)*length/2,Math.sin(angle)*length/2,-i*.035,(wings===1?[0xffb86b,0xff715c,0xffe5a9]:[0x5df8dc,0x67a9ff,0xc099ff])[i%3],.06)
  feather.rotation.z=side*angle
 }
 fans.push({side,wing})
}
const head=joint(torso,0,2.64,0)
// Revolve a rounded profile. The smile follows the cylinder instead of floating off it.
const profile=[[0,-.65],[.39,-.65],[.48,-.63],[.555,-.58],[.612,-.505],[.634,-.43],[.64,-.36],[.64,.36],[.634,.43],[.612,.505],[.555,.58],[.48,.63],[.39,.65],[0,.65]]
const skull=new T.Mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),new T.MeshStandardMaterial({color:skin}))
skull.castShadow=true
head.add(skull)
if(g.head===1)head.scale.set(1.15,.96,1.1)
if(g.head===2)head.scale.set(.91,1.08,.97)
if(g.hair){
 const tone=[0,0x231f32,0xd6d6ef,0x71371b][g.hair]
 block(head,1.31,.36,1.28,0,.526,-.025,tone,.16)
 for(let j=0;j<5;j++)block(head,.27,.26+.08*(j%2),.32,(j-2)*.235,.485,.488-.035*Math.abs(j-2),tone,.08).rotation.z=-.24
}
for(const s of [-1,1]){
 if(g.lash)block(head,.109,.026,.025,s*.196,.274,.616,0x181322).rotation.z=s*.42
 if(g.brow)block(head,.185,.036,.035,s*.16,.363,.614,0x352129).rotation.z=-s*.11
}
const ink=new T.MeshBasicMaterial({color:[0x140f0e,0xb13a54,0x733729][g.lips]||0x140f0e})
const iris=new T.MeshBasicMaterial({color:[0x140f0e,0x164abe,0x7528c2][g.eyes]||0x140f0e})
const sphere=new T.SphereGeometry(1,20,14)
function dot(point,w,h,d){
 const mark=new T.Mesh(sphere,h>.08?iris:ink)
 mark.position.copy(point);mark.scale.set(w,h,d)
 mark.rotation.y=Math.atan2(point.x,point.z)
 head.add(mark)
}
function facePoint(x,y){return new T.Vector3(x,y,Math.sqrt(.64**2-x*x)+.003)}
for(const side of [-1,1])dot(facePoint(side*.134,.19),.047,.105,.013)
const arc=[]
for(let i=-12;i<=12;i++){
 const t=i/12
 arc.push(facePoint(.25*t,-.355+.194*t*t))
}
head.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(arc),32,.023,8),ink))
for(const tip of [arc[0],arc[24]])dot(tip,.023,.023,.023)
if(g.glasses){
 const color=g.glasses===1?0x9746df:0x218fc1
 for(const s of [-1,1])block(head,.44,.29,.072,.235*s,.17,.642,color,.08)
 block(head,.12,.045,.05,0,.21,.651,0xffcc76)
}
if(hat===1){
 for(const s of [-1,1])block(head,.49,.28,.09,.26*s,.18,.63,0x201e37,.04)
 block(head,.2,.06,.06,0,.2,.65,0x211e32)
}
if(hat===2){
 for(const s of [-1,1]){
  block(head,.15,.51,.45,.67*s,.05,0,0x423970,.06)
  block(head,.085,.34,.32,.77*s,.05,0,0xac87ff)
  block(head,.085,.66,.19,.657*s,.39,0,0x433765)
 }
 block(head,1.37,.09,.19,0,.71,0,0x433765)
}
if(hat===3){
 block(head,1.09,.16,.83,0,.66,0,0xffac22)
 for(const x of [-.46,0,.46])block(head,.16,.2,.18,x,.8,-.02,0xffcb38).rotation.z=.78
}
for(const side of [-1,1]){
 if(face===1)block(head,.165,.08,.035,side*.32,-.04,.56,0xff7e8c).rotation.y=side*.52
 if(face===2)for(let i=0;i<3;i++){
  const x=side*(.24+i*.055);block(head,.029,.03,.034,x,-.04+.045*(i%2),Math.sqrt(.41-x*x),0x904727,.008)
 }
}
if(face===3)for(const z of [0,Math.PI/2])block(head,.04,.18,.04,.33,-.05,.56,0xffdd39,.012).rotation.z=z
const limbs=[-1,1].map(s=>{
 const arm=joint(torso,s*1.45,1.86,0),elbow=joint(arm,0,-.92,0)
 if(jacket)block(arm,.98,1.64,1,0,-.65,0,jacket,.06)
 if(g.hand&&s===-1){
  block(elbow,.09,1.4,.09,0,-.56,.54,0xffb331)
  block(elbow,.28,.28,.22,0,.21,.54,0xffed6f).rotation.z=.785
 }
 if(jersey){block(arm,.95,.55,.98,0,-.15,0,orange);block(arm,.96,.06,.99,0,-.39,0,0xffffff,.015)}
 block(arm,.91,1.065,.95,0,-.4225,0,skin)
 block(elbow,.89,.75,.92,0,-.37,0,skin)
 block(elbow,.91,.35,.94,0,-.944,0,skin,.055)
 const leg=joint(hips,s*.49,0,0),knee=joint(leg,0,-.96,0)
 block(leg,.935,.98,.945,0,-.47,0,g.denim?(g.denim===1?0x34579a:0x191724):(jersey||((Math.floor(look/4294967296)>>10)&3)?shorts:skin))
 block(leg,.95,.26,.96,0,-.122,0,orange)
 block(knee,.916,.8,.92,0,-.395,0,g.denim?(g.denim===1?0x34579a:0x191724):(jersey||((Math.floor(look/4294967296)>>10)&3)?shorts:skin))
 block(knee,.93,.255,1.02,0,-.91,.047,boot||skin,.04)
 if(boot){block(knee,.98,.32,1.2,0,-.854,.11,boot,.055);block(knee,.99,.08,1.21,0,-1,.11,0xedecfa)}
 return {s,arm,elbow,leg,knee}
})

 const eyes=head.children.filter(mesh=>mesh.geometry===sphere&&mesh.scale.y>.08)
 function pose(time,turn,tilt,emote=0){
  const breath=Math.sin(time*2.05)
  const sway=Math.sin(time*.82)
  torso.scale.x=width(g.trunk)
  for(const {s,arm,leg} of limbs){
   const side=s<0?'right':'left'
   arm.scale.x=width(g[side+'Arm'])/torso.scale.x
   arm.position.x=s*(.97+.48*arm.scale.x)
   leg.scale.x=width(g[side+'Leg'])
  }
  orbit.forEach((gem,i)=>{
   const a=time*1.3+i*Math.PI/5
   gem.position.set(Math.cos(a)*2.43,g.aura===1?2.6+Math.sin(a)*.8:(i*.66+time)%5.7,Math.sin(a)*1.7)
   gem.rotation.z=a
  })
  for(const {side,wing} of fans)wing.rotation.y=side*(.34+.22*Math.sin(time*2.7))
  player.rotation.y=turn
  const beat=Math.sin(time*4)
  player.position.y=emote===3?.13*Math.abs(beat):0
  player.rotation.z=gesture===2?.075*sway:emote===3?.095*beat:0
  const flight=Math.max(0,Math.sin(time*3))
  if(gesture===5)player.position.y=.91*flight
  if(gesture===6)player.position.y=.28+.21*sway
  if(gesture===9)player.scale.setScalar(.15+.85*Math.min(1,(time%4)*2))
  torso.position.y=.018*breath
  torso.rotation.set(-.025-.01*breath,.046+.022*sway,.019+.013*sway)
  head.rotation.set(tilt+.014*breath,-.035+.072*Math.sin(time*.73),-.023*sway)
  const blink=Math.max(0,1-Math.abs((time+1.3)%4.9-2.45)*10)
  for(const eye of eyes)eye.scale.y=.105-.093*blink
  for(const {s,arm,elbow,leg} of limbs){
   arm.rotation.x=.045+s*.061+.024*Math.sin(time*1.12+s)
   arm.rotation.z=s*(.085+.012*breath)
   elbow.rotation.x=-.206+.014*sway
   leg.position.set(s*.534,0,s*.08);leg.rotation.y=s*.083
   leg.rotation.x=(gesture===1||emote===3)?s*.35*beat:0
   if(gesture===3||gesture===4||gesture===7||gesture===8){
    const stride=Math.sin(time*(gesture===4?8:4))*s
    leg.rotation.x=stride*(gesture===4?.8:.49)
    arm.rotation.x=gesture===7?1.93+.65*stride:gesture===8?time*3+s*1.57:-leg.rotation.x
    if(gesture===4)elbow.rotation.x=.92
   }
   if(gesture===5){arm.rotation.z=s*(.12+1.3*flight);leg.rotation.x=s*.3*flight}
   if(gesture===6)arm.rotation.z=s*(1.29+.24*beat)
   if(emote===1&&s===1){arm.rotation.z=1.63+.19*beat;elbow.rotation.z=.72+.35*beat}
   else {
    elbow.rotation.z=0
    if(emote===2)arm.rotation.z=s*(2.16+.18*beat)
    if(emote===3)arm.rotation.z=s*(.82+.42*beat)
   }
  }
 }
 return {player,pose}
}
