// Radial tracks use metres along the route (d) and sideways offset (u).
const regions=[
 ['Rừng Ngọc',0x65bc81,0x167969,0xafffd0],
 ['Đồi Hổ Phách',0xe5ae62,0xb7563e,0xffc837],
 ['Đỉnh Sương',0xd6edf5,0x537fb3,0x65ebff],
 ['Vườn Anh Đào',0xd991ac,0x9a4067,0xffb1ef],
 ['Thung Lũng Tím',0x8e80d1,0x554695,0xdcb0ff],
 ['Miệng Núi Lửa',0x645663,0x352f46,0xff6238]
]
const islands=[],bridges=[],hazards=[],crystals=[],blockers=[],steps=[],balloons=[]
const batch=new Map(),tmp=new T.Object3D()
const shapes={
 box:new T.BoxGeometry(),stone:new T.DodecahedronGeometry(1),
 drum:new T.CylinderGeometry(1,1,1,32),cliff:new T.CylinderGeometry(1,.62,1,16),
 cone:new T.ConeGeometry(1,1,8),gem:new T.OctahedronGeometry(1),
 ring:new T.TorusGeometry(1,.058,6,32)
}
const matte=new T.MeshStandardMaterial({flatShading:true,roughness:.93})
const glow=new T.MeshBasicMaterial()
let seed=2911
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function part(kind,color,x,y,z,w,h,d,rotation=0,lit=false,rz=0){
 const key=kind+(lit?'!':'')
 if(!batch.has(key))batch.set(key,[])
 tmp.position.set(x,y,z);tmp.rotation.set(0,rotation,rz);tmp.scale.set(w,h,d);tmp.updateMatrix()
 batch.get(key).push([tmp.matrix.clone(),color])
}
function flush(){
 for(const [key,items] of batch){
  const bright=key.endsWith('!')
  const mesh=new T.InstancedMesh(shapes[key.replace('!','')],bright?glow:matte,items.length)
  items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))})
  mesh.receiveShadow=!bright
  mesh.castShadow=key==='stone'||key==='cone'||key==='box'
  mesh.computeBoundingSphere();scene.add(mesh)
 }
 batch.clear()
}
function point(k,d,u=0){
 const a=k*PI/3
 return [d*sin(a)+u*cos(a),-d*cos(a)+u*sin(a)]
}
function axis(k,x,z){return [x*sin(k*PI/3)-z*cos(k*PI/3),x*cos(k*PI/3)+z*sin(k*PI/3)]}
function tree(k,x,z,s){
 const [,land,bark,accent]=regions[k]
 blockers.push({x,z,r:1.25*s})
 part('drum',0x684639,x,2.6*s,z,.69*s,5.2*s,.69*s)
 if(k===1){
  part('box',0x3a836b,x,3.6*s,z,1.9*s,7.2*s,1.9*s)
  part('box',0x3a836b,x,3*s,z,5*s,1.2*s,1.4*s)
  part('box',0x3a836b,x+2*s,4*s,z,1.16*s,2.8*s,1.16*s)
  part('stone',0xff956d,x,7.25*s,z,.7*s,.58*s,.7*s)
 }else if(k===4||k===5){
  for(let i=-1;i<=1;i++)part('gem',i===0?accent:bark,x+i*1.6*s,3.8*s,z,1.7*s,(i?4.3:6.2)*s,1.6*s,0,false,-i*.32)
 }else if(k===3){
  for(let i=-1;i<=1;i++)part('stone',i?0xfc90af:0xffc3d3,x+i*2.25*s,(i?6:8.4)*s,z,3.5*s,3*s,3.6*s)
 }else for(let i=0;i<3;i++){
  const r=(4.4-.85*i)*s
  part('cone',k===2?[0x426d84,0x83afbf,0xf6ffff][i]:[0x145351,0x218076,0x54ac77][i],x,(5.2+i*2.65)*s,z,r,6.8*s,r)
 }
}
function arch(k,d,col){
 const [x,z]=point(k,d)
 for(const u of [-4.5,4.5]){
  const [a,b]=point(k,d,u)
  part('box',0x263a48,a,4,b,1.3,8,1.6,-k*PI/3)
  part('box',col,a,7,b,1.42,.66,1.72,-k*PI/3,true)
 }
 part('box',0x344856,x,8.4,z,12.6,1.3,2.1,-k*PI/3)
 part('gem',col,x,9.6,z,1,1.7,1,0,true)
}
function buildIsland(k,n,d,r){
 const [x,z]=point(k,d),id=islands.length
 const [,land,dark,col]=regions[k]
 const island={x,z,r,k,n,d,id};islands.push(island)
 part('drum',land,x,-.68,z,r,1.36,r)
 part('cliff',dark,x,-5,z,r*.99,8,r*.99)
 part('cliff',0x324757,x,-13,z,r*.78,13,r*.78)
 part('cone',0x273549,x,-24,z,r*.52,16,r*.52,0,false,PI)
 for(let j=0;j<14;j++){
  const a=j*2*PI/14,rad=r*(.7+rand()*.22)
  part('stone',j%2?dark:0x3e5264,x+rad*sin(a),-6,z+rad*cos(a),3.3,4+rand()*10,3.3)
 }
 if(!id)return
 for(const u of [-1,1]){
  for(let j=0;j<6;j++){
   const [tx,tz]=point(k,d+(j-2.5)*5.4,u*(11+rand()*5))
   tree(k,tx,tz,.63+rand()*.76)
  }
  for(let j=0;j<14;j++){
   const [tx,tz]=point(k,d+rand()*32-16,u*(5+rand()*10))
   part('stone',j%3?dark:col,tx,.27,tz,.48+rand()*.48,.55+rand()*.64,.52)
  }
  const [wx,wz]=point(k,d+3,u*r*.98)
  part('box',k===5?0xff692f:0x76e3f5,wx,-23,wz,3,46,6,-k*PI/3,true)
 }
 part('drum',dark,x,.018,z,5,.036,5)
 part('drum',land,x,.045,z,4.45,.03,4.45)
 const jewel=new T.Mesh(shapes.gem,new T.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.36,flatShading:true}))
 jewel.position.set(x,2.6,z);jewel.scale.set(1.32,2,1.32);scene.add(jewel)
 const halo=new T.Mesh(shapes.ring,new T.MeshBasicMaterial({color:col}))
 halo.position.copy(jewel.position);halo.scale.setScalar(2.5);scene.add(halo)
 crystals.push({jewel,halo,island})
 if(n===5)arch(k,d+9,col)
}
// Collision and drawing use exactly the same bridge spans.
function spanDeck(k,start,end,u,w,y,c){
 const mid=(start+end)/2,[x,z]=point(k,mid,u)
 bridges.push({k,start,end,u,w,y})
 part('box',0x504646,x,y-.62,z,w,1.03,end-start,-k*PI/3)
 part('box',c,x,y-.12,z,w,.24,end-start,-k*PI/3)
 for(const s of [-1,1]){
  const [a,b]=point(k,mid,u+s*(w/2-.18))
  part('box',regions[k][3],a,y+.02,b,.16,.04,end-start,-k*PI/3,true)
 }
}
function road(k,n,a,b){
 const length=b-a
 if(n===1||n===3){
  spanDeck(k,a,b,0,9,0,0xd1ae83)
  for(let j=1;j<length;j+=2.3){
   const [x,z]=point(k,a+j)
   part('box',0x9b7558,x,.02,z,8.3,.035,.091,-k*PI/3)
  }
 }else{
  const gap=n===2?3:3.6,count=n===2?4:5
  const len=(length-gap*(count-1))/count
  for(let j=0;j<count;j++){
   const start=a+j*(len+gap),shift=n>=4?sin(j*PI/2)*2.25:0
   spanDeck(k,start,start+len,shift,8,j===0||j===count-1?0:n===5?1.45:0,j%2?0xd2c5ad:0x97acbc)
  }
 }
 if(n===3||n===5){
  for(const t of n===3?[.24,.53,.8]:[.5]){
   const d=a+length*t,[x,z]=point(k,d)
   const laser=new T.Mesh(shapes.box,new T.MeshBasicMaterial({color:0xff3849}))
   laser.scale.set(9,.46,.65);laser.rotation.y=-k*PI/3
   laser.position.set(x,n===3?.66:2.05,z);scene.add(laser)
   hazards.push({k,d,laser,base:laser.position.y,phase:k+t*6})
  }
 }
}
buildIsland(0,0,0,42)
part('drum',0x314c55,0,.008,0,11,.016,11)
part('drum',0x91eed3,0,.024,0,10.6,.022,10.6)
part('drum',0x436069,0,.048,0,10.1,.03,10.1)
for(let k=0;k<6;k++){
 const col=regions[k][3]
 arch(k,34,col)
 for(let j=0;j<4;j++){
  const [x,z]=point(k,14+j*5)
  part('box',col,x,.046,z,1.4,.065,2.2,-k*PI/3,true)
 }
 for(const u of [12,16,19]){
  const [x,z]=point(k,28+rand()*5,u)
  tree(k,x,z,.75+rand()*.65)
 }
 const [x,z]=point(k,24,9)
 part('box',0x31455a,x,2.5,z,5,5,5)
 part('cone',col,x,6.3,z,4.65,3.5,4.65,PI/4)
 part('box',0xffdf9c,x,2.3,z,5.1,1.25,2.2,0,true)
}
flush()
for(let k=0;k<6;k++){
 for(let n=1;n<=5;n++){
  const d=106+92*(n-1)
  buildIsland(k,n,d,24)
  road(k,n,n===1?41:d-69,d-23)
 }
 flush()
}
// Distant sky scenery.
for(let i=0;i<96;i++){
 const x=rand()*1200-600,z=rand()*1200-600,y=rand()>.5?-38-rand()*40:56+rand()*48
 for(let j=-1;j<=1;j++)part('stone',0xe4f6fa,x+j*15,y,z,18,j?6:12,12,0,true)
}
for(let i=0;i<14;i++){
 const balloon=new T.Group()
 const bag=new T.Mesh(shapes.stone,new T.MeshStandardMaterial({color:regions[i%6][3],flatShading:true}))
 bag.scale.set(6,7.5,6);balloon.add(bag)
 const basket=new T.Mesh(shapes.box,new T.MeshStandardMaterial({color:0x8b5c3d}))
 basket.scale.set(3,2,3);basket.position.y=-9;balloon.add(basket)
 const [x,z]=point(i%6+.43,85+rand()*300)
 balloon.position.set(x,23,z);balloons.push(balloon);scene.add(balloon)
}
flush()
