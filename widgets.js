const symbols={
 pass:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
 fail:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9l6 6m0-6-6 6',
 wait:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
 verified:'M12 2 20 5v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-6',

 eye:'M2 12Q12-3 22 12Q12 27 2 12ZM15.5 12A3.5 3.5 0 1 1 8.5 12A3.5 3.5 0 1 1 15.5 12Z',
 hidden:'M3 3L21 21M9 5.7Q16 3.5 22 12Q21 14 18.6 16M14 18.4Q7 20 2 12Q3.2 9.7 5.6 8M9.5 9.5A3.5 3.5 0 0 0 14.5 14.5',
 calendar:'M7 2V6M17 2V6M3 9H21M5 4H19Q21 4 21 6V19Q21 21 19 21H5Q3 21 3 19V6Q3 4 5 4ZM7 13H7.4M12 13H12.4M17 13H17.4M7 17H7.4M12 17H12.4',
 back:'M15 4L7 12L15 20',right:'M9 5L16 12L9 19',
 switch:'M3 8H21L17 4M21 16H3L7 20',
 trash:'M3 6H21M9 6V3H15V6M5 6L6 20Q6 21 8 21H16Q18 21 18 20L19 6M10 10V17M14 10V17',
 female:'M5.2 15.8Q2 16 2 14.5C4.6 12 2.6 2 12 2S19.4 12 22 14.5Q22 16 18.8 15.8M6.6 9.4Q10.6 8.6 12 5.5Q14.1 9 17.4 9.4C17.3 17.3 6.7 17.3 6.6 9.4ZM9.3 14.8V16.5Q4 17.3 3 22M14.7 14.8V16.5Q20 17.3 21 22M9.3 16.5Q12 21 14.7 16.5',
 male:'M6 10C4 6 6 2.2 11 2.2H18L17 4Q20 5 18 10M6 9C7.8 8.9 10 7.5 11 5.8C12 7.4 15 8.4 18 8.4L17.5 11C16.2 16.4 7.8 16.4 6.5 11ZM9.3 14.5V16.5L5.6 18Q3.3 19 3 22M14.7 14.5V16.5L18.4 18Q20.7 19 21 22M9.3 16.5L12 19.3L14.7 16.5'
}
function icon(key){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65"><path d="'+symbols[key]+'"/></svg>'
}
function showPassword(visible){
 const field=$('password'),eye=$('eye')
 if(!field||!eye)return
 field.type=visible?'text':'password'
 eye.setAttribute('aria-label',visible?'Ẩn mật khẩu':'Hiện mật khẩu')
 eye.setAttribute('aria-pressed',String(visible))
 eye.innerHTML=icon(visible?'hidden':'eye')
}
function monthDays(y,m){return new Date(y,m,0).getDate()}
function openBirthday(){
 const input=$('birthday'),now=new Date(),max=now.getFullYear()
 let [y,m,d]=input.value?input.value.split('-').map(Number):[max-18,1,1]
 modal('<h2>Chọn ngày sinh</h2><div id="wheels"></div><p id="dateError" role="alert" hidden></p><button class="primary" id="setDate">Xác nhận</button>')
 const base=$('wheels'),height=44
 function wheel(name,end,current,change){
  const col=document.createElement('div')
  col.className='wheel';col.tabIndex=0;col.setAttribute('role','spinbutton');col.setAttribute('aria-label',name)
  base.append(col)
  const min=name==='Năm'?1900:1
  let value=current
  function choose(n){
   value=Math.max(min,Math.min(end,n))
   col.scrollTop=(value-min)*height
   paint()
  }
  function paint(){
   value=Math.max(min,Math.min(end,Math.round(col.scrollTop/height)+min))
   const old=col.querySelector('.picked')
   if(old)old.className=''
   col.children[value-min].className='picked'
   col.setAttribute('aria-valuenow',value)
   change(value)
  }
  function fill(last){
   end=last
   if(col.childElementCount===last-min+1)return
   col.setAttribute('aria-valuemin',min);col.setAttribute('aria-valuemax',end)
   col.replaceChildren()
   for(let n=min;n<=end;n++){
    const item=document.createElement('div')
    item.textContent=(name==='Tháng'?'Tháng ':'')+n
    item.onclick=()=>choose(n)
    col.append(item)
   }
   choose(value)
  }
  fill(end)
  col.onscroll=paint
  col.onkeydown=e=>{
   const next={ArrowUp:value-1,ArrowDown:value+1,PageUp:value-10,PageDown:value+10,Home:min,End:end}[e.key]
   if(typeof next==='number'){e.preventDefault();choose(next)}
  }
  return {fill,paint}
 }
 const day=wheel('Ngày',monthDays(y,m),d,n=>d=n)
 const month=wheel('Tháng',12,m,n=>{m=n;day.fill(monthDays(y,m))})
 const year=wheel('Năm',max,y,n=>{y=n;day.fill(monthDays(y,m))})
 $('setDate').onclick=()=>{
  year.paint();month.paint();day.paint()
  if(new Date(y,m-1,d)>new Date()){
   $('dateError').hidden=false;$('dateError').textContent='Ngày sinh không thể ở tương lai.';return
  }
  input.value=[y,m,d].map(n=>String(n).padStart(2,'0')).join('-')
  $('dateText').textContent=d+' tháng '+m+' năm '+y
  $('dateButton').classList.add('filled');sheet.close()
 }
}
document.addEventListener('click',e=>{
 if(e.target.closest('#eye'))showPassword($('password').type==='password')
 if(e.target.closest('#dateButton'))openBirthday()
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)showPassword(false)})
