const {randomBytes,createHash}=require('node:crypto')
const cookie='__Host-noxnews', lifetime=7*86400
const validId=id=>typeof id==='string'&&/^\d{13}-[0-9a-f]{20}$/.test(id)
const authorId=uid=>createHash('sha256').update('nxNews:'+uid).digest('hex')
const fail=(status,message)=>{throw Object.assign(new Error(message),{http:status})}
function clean(value,min,max,lines=false){
 if(typeof value!=='string')fail(400,'Hãy điền đủ các trường.')
 const s=value.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim()
 const result=lines?s:s.replace(/\s+/g,' ')
 if(result.length<min||result.length>max)fail(400,'Kiểm tra độ dài tiêu đề và nội dung.')
 return result
}
function fields(body){
 const {topic,cover}=body
 if(!['ai','cong-nghe','khoa-hoc','doi-song','sang-tao','du-lich','game'].includes(topic)
   ||!Number.isInteger(cover)||cover<0||cover>7)fail(400,'Chọn chuyên mục và ảnh bìa.')
 return {title:clean(body.title,5,140),body:clean(body.body,20,12000,true),topic,cover}
}
const publicPost=({owner,...post})=>({...post,authorId:authorId(owner)})
const profile=user=>({name:(user.name||'Thành viên').trim().slice(0,60)||'Thành viên',id:authorId(user.uid),admin:user.uid===process.env.ADMIN_UID})
async function challenge(token){
 if(!process.env.TURNSTILE_SECRET_KEY)fail(503,'Chưa thể xác minh.')
 if(typeof token!=='string'||!token||token.length>2048)fail(400,'Cần xác minh CAPTCHA.')
 const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
   method:'POST',body:new URLSearchParams({secret:process.env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(8000)})
 const v=await r.json()
 if(!v.success||v.action!=='login'||v.hostname!=='noxeras.xyz')fail(403,'Xác minh đã hết hạn. Hãy thử lại.')
}
const denied=()=>fail(401,'Hãy đăng nhập lại để tiếp tục.')
function handler(connect,verify=challenge){
 return async (req,res)=>{
  res.setHeader('Cache-Control','private, no-store')
  try{
   const {op,id}=req.query
   if(req.method==='GET'&&op==='list'){
    const {before}=req.query
    if(before&&!validId(before))fail(400,'Mốc đọc không hợp lệ.')
    const db=await connect()
    const q=new URLSearchParams({orderBy:'"$key"',limitToLast:'21'})
    if(before)q.set('endAt',JSON.stringify(before))
    const {value}=await db.read('posts','?'+q)
    const keys=Object.keys(value||{}).filter(k=>validId(k)&&k!==before).sort().reverse()
    const posts=keys.slice(0,20).map(k=>publicPost(value[k]))
    res.setHeader('Cache-Control','public, max-age=0, s-maxage=5, stale-while-revalidate=10')
    return res.json({posts,more:keys.length>=20})
   }
   if(req.method==='GET'&&op==='article'){
    if(!validId(id))fail(404,'Không tìm thấy bài viết.')
    const {value}=await (await connect()).read('posts/'+id)
    if(!value)fail(404,'Bài viết không còn tồn tại.')
    return res.json(publicPost(value))
   }
   const me=req.method==='GET'&&op==='me'
   if(!me){
    if(req.method!=='POST')fail(405,'Phương thức không hợp lệ.')
    if(req.headers.origin!=='https://noxeras.xyz'||req.headers['content-type']?.split(';')[0]!=='application/json')fail(403,'Hãy truy cập noxeras.xyz để tiếp tục.')
   }
   const setCookie=(value,seconds)=>res.setHeader('Set-Cookie',cookie+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+seconds)
   if(op==='logout'){setCookie('',0);return res.json({ok:true})}
   const b=req.body||{}
   if(op==='login'){
    if(typeof b.credential!=='string'||b.credential.length>8192)denied()
    await verify(b.token)
    const {auth}=await connect()
    const user=await auth.verifyIdToken(b.credential,true).catch(denied)
    if(user.firebase?.sign_in_provider!=='google.com'||!user.email_verified||!(Date.now()/1000-user.auth_time<300))denied()
    const session=await auth.createSessionCookie(b.credential,{expiresIn:lifetime*1000})
    setCookie(session,lifetime)
    return res.json(profile(user))
   }
   const session=req.cookies?.[cookie]
   if(!session&&me)return res.json(null)
   if(!session)denied()
   const db=await connect()
   const u=await db.auth.verifySessionCookie(session,true).catch(()=>null)
   if(me)return res.json(u?profile(u):null)
   if(!u)denied()
   const now=Date.now()
   if(op==='create'){
    const content=fields(b)
    const limit='limits/'+authorId(u.uid)
    const prev=await db.read(limit)
    if(now-prev.value<30000||!await db.write(limit,now,prev.tag))fail(429,'Vui lòng chờ 30 giây giữa hai bài viết.')
    const post={...content,owner:u.uid,author:profile(u).name,created:now,id:now+'-'+randomBytes(10).toString('hex')}
    if(!await db.write('posts/'+post.id,post,'null_etag'))fail(409,'Hãy thử đăng lại.')
    return res.json(publicPost(post))
   }
   if(!['edit','delete'].includes(op)||!validId(id))fail(400,'Yêu cầu không hợp lệ.')
   const path='posts/'+id
   const {value:old,tag}=await db.read(path)
   if(!old)fail(404,'Bài viết không còn tồn tại.')
   if(old.owner!==u.uid&&!(op==='delete'&&profile(u).admin))fail(403,'Bạn không có quyền thực hiện thao tác này.')
   if(b.version!==(old.updated||old.created))fail(409,'Bài đã thay đổi. Hãy tải lại.')
   const next=op==='delete'?null:{...old,...fields(b),updated:now}
   if(!await db.write(path,next,tag))fail(409,'Bài đã thay đổi. Hãy tải lại.')
   return res.json(next?publicPost(next):{ok:true})
  }catch(e){
   if(!e.http)console.error('News API',e.code||(/^database-\d+$/.test(e.message)?e.message:'unavailable'))
   return res.status(e.http||503).json({message:e.http?e.message:'Chưa kết nối được máy chủ. Vui lòng thử lại.'})
  }
 }
}
module.exports={handler,challenge}
