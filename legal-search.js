;(()=>{
 const field=document.getElementById('legalQuery')
 const normalize=s=>s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
 field.addEventListener('input',()=>{
  const value=normalize(field.value)
  let count=0
  for(const item of document.querySelectorAll('main.legal section[id]')){
   item.hidden=!normalize(item.textContent).includes(value)
   if(!item.hidden)count++
   const link=document.querySelector('.contents a[href="#'+item.id+'"]')
   if(link)link.hidden=item.hidden
  }
  document.getElementById('legalCount').textContent=value?count+' mục phù hợp':''
 })
})()
