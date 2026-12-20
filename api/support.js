const {randomUUID}=require('node:crypto')
const topics={login:'Đăng nhập',play:'Hiển thị nhân vật',privacy:'Dữ liệu cá nhân',report:'Báo cáo người dùng',appeal:'Khiếu nại',deactivate:'Vô hiệu hóa tài khoản',delete:'Xóa tài khoản',chat:'Bạn bè và trò chuyện',other:'Góp ý'}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 const {DEV_EMAIL,MAIL_FROM_EMAIL,BREVO_API_KEY,TURNSTILE_SECRET_KEY}=process.env
 const configured=!!(DEV_EMAIL&&MAIL_FROM_EMAIL&&BREVO_API_KEY&&TURNSTILE_SECRET_KEY)
 const fail=(status,code)=>res.status(status).json({code})
 if(req.method==='GET')return res.status(configured?200:503).json({ready:configured})
 if(req.method!=='POST')return fail(405,'method')
 if(!configured)return fail(503,'offline')
 if(req.headers.origin!=='https://noxeras.xyz'||!req.headers['content-type']?.startsWith('application/json'))return fail(403,'origin')
 const {email,topic,message,token}=req.body||{}
 if(typeof topic!=='string'||!Object.hasOwn(topics,topic)||typeof email!=='string'||email.length>254||
 !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)||
 typeof message!=='string'||message.trim().length<15||message.length>2000)return fail(400,'invalid')
 if(typeof token!=='string'||!token||token.length>2048)return fail(403,'challenge')
 try{
  const verdict=await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',
   body:new URLSearchParams({secret:TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(8000)})).json()
  if(!verdict.success||verdict.action!=='support'||verdict.hostname!=='noxeras.xyz')return fail(403,'challenge')
  const ticket='NX-'+randomUUID().slice(0,8).toUpperCase()
  const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',signal:AbortSignal.timeout(10000),
   headers:{'api-key':BREVO_API_KEY,'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({sender:{name:'Noxeras Support',email:MAIL_FROM_EMAIL},to:[{email:DEV_EMAIL}],
    subject:'['+ticket+'] '+topics[topic],replyTo:{email},
    textContent:['Noxeras Support',ticket,topics[topic],'Email người gửi chưa xác minh',email,'',message.trim()].join('\n')})})
  if(!response.ok)return fail(502,'mail')
  res.status(201).json({ticket})
 }catch{return fail(503,'offline')}
}
