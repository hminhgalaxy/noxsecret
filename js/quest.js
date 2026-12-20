const saveKey='nx.sky.1.'+decodeURIComponent(location.hash.slice(1))
const atlas=$('atlas'),goal=$('goal'),needle=$('needle')
let savedGame={}
try{savedGame=JSON.parse(localStorage.getItem(saveKey))||{}}catch{}
const claimed=new Set((Array.isArray(savedGame.claimed)?savedGame.claimed:[]).filter(i=>Number.isInteger(i)&&i>=1&&i<=30))
let checkpoint=claimed.has(savedGame.last)?savedGame.last:0
let won=claimed.size===30&&!!savedGame.won,finalBuilt=false,toastUntil=0,focusRoute=0,guideClock=0
let grounded=true,standingY=0
const finale=new T.Group()
scene.add(finale)
function saveQuest(){
 try{localStorage.setItem(saveKey,JSON.stringify({claimed:[...claimed],last:checkpoint,won}))}catch{goal.title='Không thể lưu trên thiết bị này'}
}
function notify(msg,t=2.8){
 $('reward').textContent=msg;$('reward').hidden=false;toastUntil=performance.now()+t*1000
}
function destination(id){
 const {x,z,k}=islands[id]
 player.position.set(x,0,z)
 yaw=id?-k*PI/3:0
 player.rotation.y=yaw+PI
 pitch=.31;distance=15;vy=jump=0;standingY=0;grounded=true
 setDance(false);resetInput();panel.hidden=true
 checkpoint=id;focusRoute=id?k:0
 if(id&&islands[id].n===5)yaw+=PI
 saveQuest()
}
function travel(id){
 if(id&&!claimed.has(id))return
 if(atlas.open)atlas.close()
 destination(id)
 notify(id?regions[islands[id].k][0]+' · Đảo '+islands[id].n:'Đảo trung tâm')
}
$('home').onclick=()=>travel(0)
$('home').textContent='Về trung tâm'
$('menu').textContent='Rời đảo'
$('returnHub').onclick=()=>travel(0)
$('closeMap').onclick=()=>atlas.close()
$('compass').onclick=()=>{
 resetInput();panel.hidden=true
 $('mission').textContent=(won?'Đã chinh phục tháp mây! ':claimed.size===30?'Leo các bậc ở trung tâm để lấy vương miện. ':'Đi qua cầu, nhảy qua khe và tia đỏ để lấy tinh thể. ')+claimed.size+'/30 · Chọn số đã sáng để dịch chuyển.'
 const routes=$('routes');routes.replaceChildren()
 regions.forEach(([name,,,color],k)=>{
  const row=document.createElement('div'),label=document.createElement('span')
  label.textContent=name;label.style.color='#'+color.toString(16).padStart(6,'0');row.appendChild(label)
  for(let n=1;n<=5;n++){
   const b=document.createElement('button'),id=k*5+n
   b.textContent=n;b.disabled=!claimed.has(id)
   if(!b.disabled){b.style.background=label.style.color;b.style.color='#10202b'}
   b.onclick=()=>travel(id);row.appendChild(b)
  }
  routes.appendChild(row)
 })
 atlas.showModal()
}
atlas.onclose=()=>resetInput()
function clearCrystal(c){c.jewel.visible=c.halo.visible=false}
crystals.forEach(c=>{if(claimed.has(c.island.id))clearCrystal(c)})
function buildFinal(){
 if(finalBuilt)return
 finalBuilt=true
 for(let i=0;i<12;i++){
  const a=i*PI/6,y=1.5*(i+1),x=8*sin(a),z=-8*cos(a)
  steps.push({x,z,y,r:1.95})
  part('drum',0x37566a,x,y-.47,z,1.95,.8,1.95)
  part('drum',i===11?0xffce59:0x98ffe6,x,y-.08,z,1.95,.16,1.95,0,true)
 }
 const top=steps[11]
 for(let i=0;i<6;i++)part('gem',0xffd260,top.x+sin(i*PI/3),top.y+2.8,top.z+cos(i*PI/3),.55,1.15,.55,0,true)
 flush()
}
if(claimed.size===30)buildFinal()
function floorAt(x,z,y){
 let level=-Infinity
 for(const i of islands)if((x-i.x)**2+(z-i.z)**2<=i.r*i.r){level=0;break}
 if(level<0){
  const radial=Math.hypot(x,z),k=(Math.round(Math.atan2(x,-z)*3/PI)+6)%6
  if(radial>40){
   const [d,u]=axis(k,x,z)
   for(const b of bridges)if(b.k===k&&d>=b.start&&d<=b.end&&Math.abs(u)<=b.w/2+.16&&y>=b.y-.01){level=b.y;break}
  }
 }
 for(const st of steps)if(y>=st.y-.01&&(x-st.x)**2+(z-st.z)**2<st.r**2)level=Math.max(level,st.y)
 return level
}
function moveTo(x,z){
 for(const b of blockers){
  const dx=x-b.x,dz=z-b.z,r=b.r+.7
  if(dx*dx+dz*dz<r*r){
   const a=Math.atan2(dz,dx)
   x=b.x+cos(a)*r;z=b.z+sin(a)*r
  }
 }
 player.position.x=x;player.position.z=z
}
function guide(p){
 let target,label
 if(won){goal.textContent='♛  Đã phá đảo · 30/30';needle.textContent='✓';needle.style.transform='';return}
 if(finalBuilt){
  target=steps.find(s=>s.y>standingY+.05)||steps[11]
  label='Tháp mây'
 }else{
  let best=Infinity
  for(let k=0;k<6;k++){
   const i=islands.find(v=>v.id&&v.k===k&&!claimed.has(v.id))
   if(!i)continue
   const dist=Math.hypot(i.x-p.x,i.z-p.z)
   if(dist<best){best=dist;target=i}
  }
  label=regions[target.k][0]+' '+target.n
 }
 const angle=Math.atan2(target.x-p.x,p.z-target.z)+yaw
 needle.style.transform='rotate('+angle+'rad)'
 goal.textContent=label+' · '+Math.round(Math.hypot(target.x-p.x,target.z-p.z))+' m　◆ '+claimed.size+'/30'
}
function quest(dt,time){
 const p=player.position
 if(performance.now()>toastUntil)$('reward').hidden=true
 if(p.y<-13){destination(checkpoint);notify('Đã trở lại điểm lưu');return}
 for(const h of hazards){
  h.laser.position.y=h.base+.22*sin(time*3+h.phase)
  if(p.y>h.laser.position.y+.23||p.y<-.4)continue
  const [d,u]=axis(h.k,p.x,p.z)
  if(Math.abs(u)<4.7&&Math.abs(d-h.d)<.63){destination(checkpoint);notify('Nhảy qua tia đỏ trước khi chạm vào');return}
 }
 for(const c of crystals){
  if(!c.jewel.visible)continue
  const {x,z,id,k,n}=c.island
  c.jewel.rotation.y=time*1.5;c.jewel.position.y=2.5+.31*sin(time*2.8+id)
  c.halo.rotation.y=-k*PI/3;c.halo.position.y=c.jewel.position.y
  if((x-p.x)**2+(z-p.z)**2<10&&p.y>=0&&p.y<5.5){
   claimed.add(id);clearCrystal(c);checkpoint=id;saveQuest();tone(660)
   if(claimed.size===30){buildFinal();notify('Đã mở tháp mây! Chạm la bàn để về trung tâm.',6)}
   else notify(n===5?'Hoàn thành '+regions[k][0]+' · Mở la bàn để về trung tâm':'◆ '+claimed.size+'/30 · Đã lưu đảo '+n,3.5)
  }
 }
 if(!won&&finalBuilt&&grounded&&p.y>=18){
  won=true;saveQuest();tone(880);notify('♛  Bạn đã chinh phục Quần đảo trên mây!',8)
 }
 balloons.forEach((b,i)=>{b.position.y=24+3*sin(i+time*.4);b.rotation.y=time*.12})
 guideClock-=dt;if(guideClock<=0){guide(p);guideClock=.08}
}
