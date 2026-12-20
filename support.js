const helpForm=document.querySelector('#helpForm'),responseText=document.querySelector('#reply')
let challenge
async function protect(){
 try{
  await loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit')
  challenge=turnstile.render('#protect',{sitekey:publicSite,theme:'dark',size:'flexible',action:'support',language:'vi'})
 }catch{responseText.textContent='Không tải được bước bảo vệ. Hãy tải lại trang.'}
}
protect()
const topic=new URLSearchParams(location.search).get('topic')
if([...helpForm.elements.topic.options].some(x=>x.value===topic))helpForm.elements.topic.value=topic
helpForm.onsubmit=async e=>{
 e.preventDefault()
 const data=new FormData(helpForm)
 const token=data.get('cf-turnstile-response')
 if(!token){responseText.textContent='Vui lòng hoàn tất bước bảo vệ.';return}
 const submit=helpForm.querySelector('button')
 if(submit.disabled)return
 submit.disabled=true;responseText.textContent='Đang gửi yêu cầu…'
 try{
  const res=await fetch('/api/support',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({topic:data.get('topic'),message:data.get('message').trim(),email:data.get('email').trim(),token})})
  const body=await res.json()
  if(res.status===201&&body.ticket){
   responseText.textContent='Đã gửi yêu cầu '+body.ticket+'. Hãy giữ mã này và kiểm tra email để nhận phản hồi.'
   try{
    const i=sessionStorage.getItem('nx.active')
    const uid=JSON.parse(localStorage.getItem('nx.beta.slot.'+i))?.uid
    if(uid){
     const key='nx.tickets.'+uid
     const list=JSON.parse(localStorage.getItem(key)||'[]')
     list.unshift({id:body.ticket,at:Date.now(),label:helpForm.elements.topic.selectedOptions[0].textContent})
     localStorage.setItem(key,JSON.stringify(list.slice(0,50)))
    }
   }catch{}
   helpForm.hidden=true
  }else if(body.code==='invalid')responseText.textContent='Hãy kiểm tra email và viết ít nhất 15 ký tự sau khi bỏ khoảng trắng thừa.'
  else if(body.code==='challenge')responseText.textContent='Xác minh đã hết hạn. Vui lòng thử lại.'
  else throw Error()
 }catch{responseText.textContent='Chưa xác nhận được yêu cầu đã gửi. Nội dung vẫn ở đây để bạn thử lại.'}
 finally{submit.disabled=false;if(!helpForm.hidden&&challenge!==undefined)turnstile.reset(challenge)}
}
document.getElementById('faqSearch').oninput=e=>{
 const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
 const q=normalize(e.target.value.trim())
 let found=false
 for(const d of document.querySelectorAll('.faq details')){
  d.hidden=!normalize(d.textContent).includes(q)
  if(!d.hidden)found=true
 }
 document.getElementById('faqEmpty').hidden=found
}
