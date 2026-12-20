// Local forward is +Z. Each limb pivots at its upper joint.
function joint(parent,x,y,z){
 const j=new T.Group();j.position.set(x,y,z);parent.add(j);return j
}
function block(parent,w,h,d,x,y,z,color,r=.03){
 const mesh=new T.Mesh(new T.RoundedBoxGeometry(w,h,d,2,r),new T.MeshStandardMaterial({color}))
 mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh
}
const player=joint(scene,0,0,0),hips=joint(player,0,2,0),torso=joint(hips,0,0,0)
const skin=0xffc392,orange=0xff7018,ink=0x202536,cream=0xfff6de,hair=0x352522
// Two-tone training jersey with a fitted waist and raised collar.
block(hips,1.85,.4,.92,0,.12,0,ink,.09)
block(torso,1.82,1.18,.96,0,.77,0,orange,.09)
block(torso,1.99,.95,1.04,0,1.57,0,orange,.12)
block(torso,1.86,.09,.98,0,.25,0,cream)
block(torso,.89,.16,.85,0,2.04,0,ink,.07)
block(torso,.65,.27,.67,0,2.14,0,skin,.08)
block(torso,.38,.39,.05,-.54,1.58,.53,ink,.05)
for(const side of [-1,1])block(torso,.055,.22,.025,-.54+side*.079,1.58,.564,cream)
block(torso,.053,.267,.026,-.54,1.58,.564,cream).rotation.z=.65
// Number 07 on the back, readable from the follow camera.
for(const side of [-1,1]){
 block(torso,.095,.57,.033,.225+side*.135,1.5,-.529,cream)
 block(torso,.3,.094,.033,.225,1.5+side*.25,-.529,cream)
}
block(torso,.35,.096,.033,-.216,1.75,-.529,cream)
block(torso,.104,.57,.033,-.25,1.49,-.529,cream).rotation.z=.37
const head=joint(torso,0,2.79,0)
block(head,1.32,1.3,1.24,0,0,0,skin,.23)
for(const s of [-1,1]){
 block(head,.092,.182,.045,s*.222,.046,.622,0x271821,.022)
 block(head,.032,.038,.015,s*.222-.012,.094,.647,cream,.006)
 block(head,.19,.042,.045,s*.23,.228,.619,hair,.02).rotation.z=-s*.105
 block(head,.135,.244,.24,s*.65,-.045,0,skin,.065)
 block(head,.128,.41,.86,s*.626,.31,-.124,hair,.06)
}
// Swept fringe and a short tapered back.
block(head,1.39,.57,1.34,0,.58,-.044,hair,.17)
block(head,1.28,.72,.29,0,.213,-.524,hair,.13)
for(let i=0;i<3;i++){
 const tuft=block(head,.51,.368,.4,-.435+i*.415,.506+i*.068,.514,i===1?0x51342a:0x432b25,.096)
 tuft.rotation.z=.24
}
const smile=new T.QuadraticBezierCurve3(new T.Vector3(-.27,-.149,.625),new T.Vector3(0,-.438,.625),new T.Vector3(.27,-.149,.625))
head.add(new T.Mesh(new T.TubeGeometry(smile,18,.029,6),new T.MeshBasicMaterial({color:0x261920})))
const limbs=[-1,1].map(s=>{
 const arm=joint(torso,s*1.393,1.84,0),elbow=joint(arm,0,-.91,0)
 block(arm,.74,.95,.81,0,-.4,0,skin,.085)
 block(arm,.862,.71,.975,0,-.143,0,orange,.11)
 block(arm,.862,.106,.97,0,-.447,0,ink)
 block(arm,.876,.055,.99,0,-.358,0,cream)
 block(elbow,.712,.695,.795,0,-.335,0,skin,.078)
 block(elbow,.738,.385,.82,0,-.856,.023,skin,.09)
 block(elbow,.74,.153,.82,0,-.59,0,ink)
 block(elbow,.75,.047,.83,0,-.588,0,orange)
 const leg=joint(hips,s*.49,0,0),knee=joint(leg,0,-.96,0)
 block(leg,.858,1,.891,0,-.468,0,ink,.075)
 block(leg,.055,.791,.128,s*.421,-.432,0,orange)
 block(knee,.793,.739,.818,0,-.319,0,0x30384c,.064)
 const shoe=joint(knee,0,-.64,0)
 block(shoe,.87,.34,1.13,0,-.123,.114,cream,.092)
 block(shoe,.894,.118,1.178,0,-.341,.118,ink,.046)
 block(shoe,.878,.113,.289,0,-.136,-.33,orange)
 block(shoe,.51,.045,.11,0,.043,.34,ink)
 return {s,arm,elbow,leg,knee,shoe}
})
let phase=0,stride=0,air=0,groove=0
function pose(dt,time,speed,height,vy,dance){
 const ease=1-Math.exp(-17*dt)
 stride+=(Math.min(1,speed/13)-stride)*ease
 air+=((height>.015?1:0)-air)*ease
 groove+=((dance?1:0)-groove)*ease
 phase+=dt*(5+speed*.51)
 const beat=time*6,m=stride*(1-air),step=sin(phase)*m
 // Relax into a staggered stance without sliding the planted soles.
 const idle=(1-stride)*(1-air)*(1-groove),breath=sin(2.32*time)*idle
 torso.position.y=.023*breath
 hips.position.y=2+Math.abs(step)*.14-.15*groove*(1+sin(beat*2))
 hips.position.x=.071*idle+.28*sin(beat)*groove
 torso.rotation.set(.13*m-.036*idle-.012*breath,.19*step+.47*groove*cos(beat)+.118*idle,.12*groove*sin(beat)+.029*idle)
 head.rotation.x=.023*idle+.012*breath
 head.rotation.y=-torso.rotation.y*.6
 for(const {s,arm,elbow,leg,knee,shoe} of limbs){
  const swing=step*s
  leg.position.set(s*(.49+.105*idle)-hips.position.x*idle,0,s*.145*idle)
  leg.rotation.y=s*.134*idle
  // Raise arms gradually toward the apex, then lower them before landing.
  const lift=air*(.31+.49*clamp(height/5,0,1))
  const reach=.055+.05*idle+.012*breath+.09*m+lift+groove*(.58+s*.22*sin(beat))
  arm.rotation.x=(.09+s*.093)*idle+.68*swing-.29*air-.3*groove
  arm.rotation.z=s*clamp(reach,.055,.87)
  elbow.rotation.x=-clamp(.08+.191*idle+.48*m+.15*swing+.22*air+.32*groove,.08,.74)
  leg.rotation.x=-.89*swing-.22*m-air*(.28+s*.24)-groove*(.22+.29*s*sin(beat))
  knee.rotation.x=m*(.15+.91*Math.max(0,-cos(phase)*s))+air*(.58+s*.24)+groove*.42
  shoe.rotation.x=-.48*(leg.rotation.x+knee.rotation.x)*(1-idle)
 }
}
