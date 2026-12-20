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
const {skin,orange,shorts}=palette(look)
block(hips,1.88,.38,.95,0,.13,0,shorts)
block(torso,1.94,1.75,1,0,1.12,0,orange)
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
const limbs=[-1,1].map(s=>{
 const arm=joint(torso,s*1.45,1.86,0),elbow=joint(arm,0,-.92,0)
 block(arm,.91,1.065,.95,0,-.4225,0,skin)
 block(elbow,.89,.75,.92,0,-.37,0,skin)
 block(elbow,.91,.35,.94,0,-.944,0,skin,.055)
 const leg=joint(hips,s*.49,0,0),knee=joint(leg,0,-.96,0)
 block(leg,.935,.98,.945,0,-.47,0,skin)
 block(leg,.95,.26,.96,0,-.122,0,orange)
 block(knee,.916,.8,.92,0,-.395,0,skin)
 block(knee,.93,.255,1.02,0,-.91,.047,skin,.04)
 return {s,arm,elbow,leg,knee}
})

 const eyes=head.children.filter(mesh=>mesh.geometry===sphere&&mesh.scale.y>.08)
 function pose(time,turn,tilt){
  const breath=Math.sin(time*2.05)
  const sway=Math.sin(time*.82)
  player.rotation.y=turn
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
  }
 }
 return {player,pose}
}
