// Shared model for the account portraits and the full screen viewer.
window.makeCharacter=function(T,scene,look){
// Local forward is +Z. Each limb pivots at its upper joint.
function joint(parent,x,y,z){
 const j=new T.Group();j.position.set(x,y,z);parent.add(j);return j
}
function block(parent,w,h,d,x,y,z,color,r=.03){
 const mesh=new T.Mesh(new T.RoundedBoxGeometry(w,h,d,2,r),new T.MeshStandardMaterial({color}))
 mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh
}
const player=joint(scene,0,0,0),hips=joint(player,0,2,0),torso=joint(hips,0,0,0)
const {skin,orange,shorts,hat,face,gesture,jersey,wings,shape}=palette(look)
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
const ink=new T.MeshBasicMaterial({color:0x140f0e})
const sphere=new T.SphereGeometry(1,20,14)
function dot(point,w,h,d){
 const mark=new T.Mesh(sphere,ink)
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
 if(jersey){block(arm,.95,.55,.98,0,-.15,0,orange);block(arm,.96,.06,.99,0,-.39,0,0xffffff,.015)}
 block(arm,.91,1.065,.95,0,-.4225,0,skin)
 block(elbow,.89,.75,.92,0,-.37,0,skin)
 block(elbow,.91,.35,.94,0,-.944,0,skin,.055)
 const leg=joint(hips,s*.49,0,0),knee=joint(leg,0,-.96,0)
 block(leg,.935,.98,.945,0,-.47,0,jersey?shorts:skin)
 block(leg,.95,.26,.96,0,-.122,0,orange)
 block(knee,.916,.8,.92,0,-.395,0,jersey?shorts:skin)
 block(knee,.93,.255,1.02,0,-.91,.047,skin,.04)
 return {s,arm,elbow,leg,knee}
})

 const eyes=head.children.filter(mesh=>mesh.geometry===sphere&&mesh.scale.y>.08)
 function pose(time,turn,tilt,emote=0){
  const breath=Math.sin(time*2.05)
  const sway=Math.sin(time*.82)
  hips.scale.x=shape===1?.86:shape===2?1.08:1
  for(const {side,wing} of fans)wing.rotation.y=side*(.34+.22*Math.sin(time*2.7))
  player.rotation.y=turn
  const beat=Math.sin(time*4)
  player.position.y=emote===3?.13*Math.abs(beat):0
  player.rotation.z=gesture===2?.075*sway:emote===3?.095*beat:0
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
