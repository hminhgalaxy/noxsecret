// Original cover illustrations. Render each at most once per page load.
const pictures=new Map()
function paint(canvas){
 const n=+canvas.dataset.art
 if(!Number.isInteger(n)||n<0||n>7)return
 const w=canvas.clientWidth>550?1440:canvas.clientWidth>250?768:320
 canvas.width=w;canvas.height=w*5/8
 const target=canvas.getContext('2d')
 if(pictures.has(n)){target.drawImage(pictures.get(n),0,0,canvas.width,canvas.height);return}
 const buffer=document.createElement('canvas')
 buffer.width=1440;buffer.height=900
 const c=buffer.getContext('2d',{willReadFrequently:true})
 let seed=534+n
 const r=()=>((seed=seed*16807%2147483647)/2147483647)
 const {PI,sin,cos}=Math
 function rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
 function circle(x,y,a,f){c.beginPath();c.arc(x,y,a,0,PI*2);c.fillStyle=f;c.fill()}
 function path(p,f,w=0){
  c.beginPath()
  for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
  if(w){c.lineWidth=w;c.strokeStyle=f;c.stroke()}else{c.fillStyle=f;c.fill()}
 }
 function grad(g,list){list.forEach((f,i)=>g.addColorStop(i/(list.length-1),f));return g}
 const sky=(...list)=>rect(0,0,1440,900,grad(c.createLinearGradient(0,0,0,900),list))
 function glow(x,y,size,...list){circle(x,y,size,grad(c.createRadialGradient(x,y,0,x,y,size),list))}
 function stars(){for(let i=0;i<2300;i++)circle(r()*1440,r()*900,r()**5*2+.2,'#fff9')}
 function birds(x,y){
  for(let i=0;i<9;i++){
   let a=x+r()*350,b=y+r()*142,s=r()*16+5
   path([a-s,b-s*.36,a-s*.4,b-s*.31,a,b,a+s*.38,b-s*.5,a+s,b-s*.8,a+s*.33,b-s*.3,a,b+3,a-s*.43,b-s*.16],'#382a36')
  }
 }
 function pine(x,y,h,f){
  rect(x-h*.016,y-h*.94,h*.032,h,f)
  for(let j=0;j<21;j++){
   const a=y-h*(1-j/27),w=h*(.025+j/132)*(.54+r()*.67)
   path([x,a-h*.05,x-w,a+h*.21,x,a+h*.15,x+w,a+h*.19],f)
  }
 }
 function hills(y,ampl,f,trees,offset){
  let points=[0,900],v=0
  for(let x=0;x<=1440;x+=3){
   v=v*.975+(r()-.5)*8
   let z=y+ampl*(sin(x*.005+offset)+.42*sin(x*.012+offset)+.19*sin(x*.022))+v
   points.push(x,z)
   if(trees&&r()<.78)pine(x,z+6,trees*(.2+r()**2),f)
  }
  path([...points,1440,900],f)
 }
 if(n===0){
  sky('#ee5840','#ff9455','#ffd37c','#f5a567','#bd5d5c')
  glow(929,279,445,'#ffed95','#ffc96880','#ffd59600')
  circle(929,279,142,'#fff4bd')
  for(let i=0;i<85;i++){
   let x=r()*1700-150,y=r()*370,w=12+r()**3*360
   c.globalAlpha=r()*.34+.09
   path([x,y,x+w*.5,y-w*.022,x+w,y,x+w*.35,y+w*.011],'#ffe09d')
  }
  c.globalAlpha=1;birds(332,118)
  hills(388,72,'#ef8954',0,3)
  hills(431,72,'#d76149',0,4.9)
  hills(483,64,'#b34542',15,4.3)
  hills(572,81,'#783041',35,4.95)
  hills(660,99,'#431f34',58,4.6)
  hills(761,108,'#231b2c',105,5.8)
  const ink='#12141e'
  path([0,910,0,650,280,732,620,730,855,651,993,615,980,578,1021,567,1005,540,1164,495,1260,503,1440,442,1440,910],ink)
  for(let i=0;i<43;i++){
   let x=r()*1440
   if(x<625||x>1260)pine(x,x<625?765:507,(x<625?(640-x)*.77:(x-1250)*1.45)*(r()*.7+.4)+40,ink)
  }
  c.save();c.translate(1133,510)
  circle(0,-123,12,ink)
  path([-9,-113,-21,-102,-24,-62,-16,-61,-13,-89,-15,-61,-22,-8,-13,-7,0,-49,9,-5,21,-8,13,-63,11,-103,4,-114],ink)
  c.beginPath();c.roundRect(4,-107,19,43,7);c.fill()
  path([-12,-103,-28,-78,-42,-83],ink,7);path([-39,-91,-52,9],ink,3)
  path([-16,-107,-8,-113,7,-110,15,-94,0,-100],'#f57236')
  c.restore()
 }else if(n===1){
  sky('#09274d','#0c1236','#100727')
  glow(680,405,700,'#0968c0','#132c74','#0a0f2e00')
  for(let j=0;j<100;j++)for(let i=0;i<420;i++){
   let t=i*.015,b=j*.042,rad=290+73*sin(t*3+b)+44*sin(t*5-b)
   let x=710+rad*cos(t)*1.22+84*sin(b),y=449+rad*sin(t)*.89+60*cos(t*4+b)
   circle(x,y,1.8+sin(b+t),j<39?'#73fcffb0':j<68?'#658fffb0':'#b275ffb0')
  }
 }else if(n===2){
  sky('#03071c','#262348','#d36867');stars()
  glow(500,655,700,'#ffad65','#e3453a55','#54254000')
  c.translate(750,420);c.rotate(-.31)
  const ring=()=>{for(let i=0;i<170;i++){c.strokeStyle=['#fcb48466','#fc845866','#fff3bd70','#c1504844'][i%4];c.lineWidth=r()*4;c.beginPath();c.ellipse(0,0,410+r()*310,65+i*.49,0,0,PI);c.stroke()}}
  c.save();c.scale(1,-1);ring();c.restore()
  circle(0,0,322,grad(c.createLinearGradient(-230,-244,210,200),['#ffe2a1','#f08a5f','#ab454a','#401d3d','#100f27']))
  c.save();c.clip()
  for(let i=0;i<240;i++)rect(-330,r()*660-330,660,r()*6,'#ffd8b319')
  c.restore();ring()
 }else if(n===3){
  sky('#fac589','#cb7546')
  c.translate(665,430);c.rotate(-.19)
  c.shadowColor='#56241969';c.shadowBlur=35;c.shadowOffsetY=24
  rect(-480,-332,847,660,'#203c42');rect(-458,-317,802,610,'#fff2ce')
  c.shadowColor='transparent';rect(-66,-320,5,615,'#d2b791')
  for(let i=0;i<14;i++)for(let j=0;j<2;j++)rect(-413+j*404,-208+i*33,r()*175+130,4,'#ac775a96')
  rect(138,-203,29,392,'#104c52');path([138,189,167,189,153,238],'#ddb786')
  circle(461,-138,184,'#eee0c3');rect(540,-163,153,51,'#fff6e9');circle(461,-138,130,'#fffbed');circle(461,-138,113,'#502216');circle(461,-130,100,'#2b1712')
  c.rotate(.55);for(let i=0;i<8;i++)rect(-1300,-635+i*185,2500,81,'#7c43221a')
 }else if(n===4){
  sky('#196d77','#24aeac','#b9f2ca')
  for(let i=0;i<16000;i++){const x=r()*1440,y=r()*900;rect(x,y,5+r()*45,r()*3,r()<.5?'#fff3':'#005a641f')}
  c.translate(765,430);c.rotate(.2)
  for(let i=0;i<500;i++){let y=r()*650;circle((r()<.5?-1:1)*(y*.32+30+r()*55),y,r()*6,'#fff9')}
  path([0,-205,69,54,37,153,-38,153,-69,54],'#174559')
  path([0,-198,51,49,32,137,-33,137,-52,56],'#e57636')
  path([-4,-232,-135,98,-5,67],'#fffcdf');path([8,-191,94,43,8,51],'#fff2cf')
 }else if(n===5){
  sky('#53399b','#e582ab','#ffce88','#774169')
  circle(790,340,147,'#ffeebb')
  for(let k=0;k<4;k++)for(let x=0;x<1440;){
   const w=29+r()*122,y=330+k*129+r()*185-((x-750)**2)*.00042,f=['#995388','#582c69','#302353','#181935'][k]
   rect(x,y,w,900,f);rect(x+18,y-23,w*.52,52,f);rect(x+22,y-r()*133,4,180,f)
   for(let a=x+9;a<x+w-9;a+=17)for(let b=y+12;b<875;b+=23)if(r()<.31)rect(a,b,8,12,r()<.5?'#ffa974':'#ee5f87')
   x+=w-2
  }
  for(let i=0;i<5;i++){
   const p=[]
   for(let x=0;x<1450;x+=10)p.push(x,192+88*i-((x-650)**2)*.00056)
   path(p,'#211735',4)
  }
  rect(308,0,26,900,'#211735');rect(216,76,216,17,'#211735')
 }else if(n===6){
  sky('#ffc84a','#fd7328')
  c.translate(720,450);c.rotate(-.22)
  c.shadowColor='#42193855';c.shadowBlur=52;c.shadowOffsetY=38
  c.fillStyle='#1c1a32';c.beginPath();c.roundRect(-472,-213,944,426,200);c.fill()
  c.shadowColor='transparent'
  circle(-263,0,157,'#37314d');rect(-369,-34,212,68,'#100f20');rect(-297,-106,68,212,'#100f20')
  for(let i=0;i<4;i++)circle(250+cos(i*PI/2)*101,sin(i*PI/2)*101,49,['#f63a52','#35bec0','#fcae32','#7461e7'][i])
 }else{
  sky('#b7d7ea','#e9f1df','#526556')
  hills(338,68,'#739d8c',13,3)
  hills(430,100,'#427767',65,3.5)
  hills(586,90,'#20483b',155,4)
  hills(780,120,'#152f2b',201,3);birds(490,116)
 }
 c.resetTransform()
 const data=c.getImageData(0,0,1440,900),a=data.data
 for(let i=0;i<a.length;i+=4){let v=(r()-.5)*17;a[i]+=v;a[i+1]+=v;a[i+2]+=v}
 c.putImageData(data,0,0)
 target.drawImage(buffer,0,0,canvas.width,canvas.height);pictures.set(n,buffer)
}
const observer=new IntersectionObserver(entries=>{
 for(const item of entries)if(item.isIntersecting&&item.target.isConnected){observer.unobserve(item.target);paint(item.target)}
},{rootMargin:'200px'})
export function illustrate(){
 observer.disconnect()
 for(const el of document.querySelectorAll('canvas[data-art]'))observer.observe(el)
}
