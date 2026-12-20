// Local forward is +Z. Each limb pivots at its upper joint.
function joint(parent,x,y,z){
 const j=new T.Group();j.position.set(x,y,z);parent.add(j);return j
}
function block(parent,w,h,d,x,y,z,color,r=.03){
 const mesh=new T.Mesh(new T.RoundedBoxGeometry(w,h,d,2,r),new T.MeshStandardMaterial({color}))
 mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh
}
const player=joint(scene,0,0,0),hips=joint(player,0,2,0),torso=joint(hips,0,0,0)
const skin=0xffca94,orange=0xff740d,shorts=0x777982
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
let phase=0,stride=0,air=0,groove=0
function pose(dt,time,speed,height,vy,dance){
 const ease=1-Math.exp(-17*dt)
 stride+=(Math.min(1,speed/13)-stride)*ease
 air+=((height>.015?1:0)-air)*ease
 groove+=((dance?1:0)-groove)*ease
 phase+=dt*(5+speed*.51)
 const beat=time*6,m=stride*(1-air),step=sin(phase)*m
 const idle=(1-stride)*(1-air)*(1-groove)
 const breath=idle*sin(time*2.3)
 torso.position.y=.014*breath
 hips.position.y=2+Math.abs(step)*.14-.15*groove*(1+sin(beat*2))
 hips.position.x=.28*sin(beat)*groove
 torso.rotation.set(.13*m-.016*idle,.058*idle+.19*step+.47*groove*cos(beat),.015*idle+.12*groove*sin(beat))
 head.rotation.y=-torso.rotation.y*.6
 for(const {s,arm,elbow,leg,knee} of limbs){
  const swing=step*s
  leg.position.set(s*(.49+.038*idle),0,s*.073*idle)
  leg.rotation.y=s*.071*idle
  // Raise arms gradually toward the apex, then lower them before landing.
  const lift=air*(.31+.49*clamp(height/jumpHeight,0,1))
  const reach=.055+.01*idle+.006*breath+.09*m+lift+groove*(.58+s*.22*sin(beat))
  arm.rotation.x=(.035+.053*s)*idle+.68*swing-.29*air-.3*groove
  arm.rotation.z=s*clamp(reach,.055,.87)
  elbow.rotation.x=-clamp(.08+.12*idle+.48*m+.15*swing+.22*air+.32*groove,.08,.74)
  leg.rotation.x=-.89*swing-.22*m-air*(.28+s*.24)-groove*(.22+.29*s*sin(beat))
  knee.rotation.x=m*(.15+.91*Math.max(0,-cos(phase)*s))+air*(.58+s*.24)+groove*.42
 }
}
