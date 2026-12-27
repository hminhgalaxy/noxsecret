const $=s=>document.querySelector(s), end=Date.parse('2027-01-16T09:00:00+07:00')
function tick(){
 const left=Math.ceil((end-Date.now())/1000)
 if(left<=0){
 $('#clock').hidden=$('#save').hidden=true
 $('#tag').textContent='GARDEN OF DAWN · ROBLOX'
 $('main p').textContent='Đã đến ngày hẹn! Xem thông báo mới nhất từ Noxeras.'
 const link=document.createElement('a')
 link.id='save';$('#save').remove();link.href='/home';link.textContent='Xem bảng tin';$('main').append(link)
 return
 }
 document.querySelectorAll('strong').forEach((el,i)=>{el.textContent=String(Math.floor(left/[86400,3600,60,1][i])%[Infinity,24,60,60][i]).padStart(2,'0')})
 setTimeout(tick,1000)
}
tick()
const modal=$('dialog')
$('#show').onclick=()=>modal.showModal()
$('dialog button').onclick=()=>modal.close()
if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let i=0;i<30;i++){
 const f=document.createElement('span'),r=Math.random()*3+2
 f.className='f';f.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*120+'%;width:'+r+'px;height:'+r+'px;animation-delay:-'+Math.random()*9+'s'
 $('section').append(f)
}
