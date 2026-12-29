const crypto=require('node:crypto')
const connect=require('../lib/database')
const ALLOWED=new Set(['fghjd741@gmail.com','hminhgalaxy@gmail.com'])
const ORIGIN='https://noxeras.xyz', COOKIE='__Host-noxvault', LIFE=432000, MAX=524288, MAX_CHUNKS=200
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{16,64}$/.test(id)
const deny=(status,msg)=>{throw Object.assign(new Error(msg),{status})}
const isOwner=u=>!!u&&u.email_verified===true&&ALLOWED.has(String(u.email||'').toLowerCase())&&u.firebase?.sign_in_provider==='google.com'
function key(){const k=process.env.NOX_VAULT_KEY;if(!/^[a-f0-9]{64}$/.test(k||''))deny(503,'Kho lưu trữ chưa cấu hình');return Buffer.from(k,'hex')}
function encrypt(data,context){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv);c.setAAD(Buffer.from(context));const body=Buffer.concat([c.update(JSON.stringify(data)),c.final()]);return [iv,c.getAuthTag(),body].map(b=>b.toString('base64')).join('.')}
function decrypt(data,context){if(typeof data!=='string')return null;const [iv,tag,body]=data.split('.').map(x=>Buffer.from(x,'base64'));const c=crypto.createDecipheriv('aes-256-gcm',key(),iv);c.setAAD(Buffer.from(context));c.setAuthTag(tag);return JSON.parse(Buffer.concat([c.update(body),c.final()]).toString())}
async function read(db,path){const {value,tag}=await db.read(path);return {value:decrypt(value,path),tag}}
async function write(db,path,value,tag){return db.write(path,encrypt(value,path),tag)}
const cookie=(req)=>{const raw=req.headers.cookie||'';return raw.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)}
const setCookie=(res,s,n)=>res.setHeader('Set-Cookie',COOKIE+'='+s+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+n)
async function verifyCaptcha(token){
 if(!process.env.TURNSTILE_SECRET_KEY)deny(503,'CAPTCHA chưa cấu hình')
 if(typeof token!=='string'||!token||token.length>2048)deny(400,'Cần xác minh CAPTCHA')
 const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:process.env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(8000)})
 const v=await r.json();if(!v.success||v.action!=='login'||v.hostname!=='noxeras.xyz')deny(403,'Xác minh không hợp lệ')
}
function importOK(req){const expected=process.env.NOX_IMPORT_SECRET,provided=req.headers['x-nox-import'];if(!expected||typeof provided!=='string'||provided.length!==expected.length)return false;return crypto.timingSafeEqual(Buffer.from(provided),Buffer.from(expected))}
async function owner(req,db){const s=cookie(req);if(!s)return null;const u=await db.auth.verifySessionCookie(s,true).catch(()=>null);return isOwner(u)?u:null}
const chunkPath=(id,n)=>'files/'+id+'/chunks/'+n
module.exports=async function(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const op=req.query.op
 try{
  if(req.method!=='GET'&&req.method!=='POST')deny(405,'Method not allowed')
  const b=req.body||{},imp=importOK(req)&&req.method==='POST'&&['chunk','finish'].includes(op)
  if(req.method==='POST'&&!imp&&(req.headers.origin!==ORIGIN||req.headers['content-type']?.split(';')[0]!=='application/json'))deny(403,'Invalid origin')
  if(req.method==='GET'&&op==='public'){
   let unlocked=false;try{const db=await connect();unlocked=(await read(db,'publicSettings')).value?.unlocked===true}catch{}
   return res.json({unlocked})
  }
  if(req.method==='POST'&&op==='logout'){setCookie(res,'',0);return res.json({ok:true})}
  if(req.method==='POST'&&op==='login'){
   if(typeof b.credential!=='string'||b.credential.length>8192)deny(400,'Google token missing')
   await verifyCaptcha(b.token)
   const db=await connect(),u=await db.auth.verifyIdToken(b.credential,true).catch(()=>null)
   if(!isOwner(u)||Date.now()/1000-u.auth_time>300)deny(403,'Tài khoản không được cấp quyền')
   const session=await db.auth.createSessionCookie(b.credential,{expiresIn:LIFE*1000})
   setCookie(res,session,LIFE);return res.json({email:u.email})
  }
  // No database work for anonymous protected requests.
  if(!imp&&!cookie(req)){
   if(req.method==='GET'&&op==='me')return res.json(null)
   deny(401,'Sign in required')
  }
  const db=await connect(),u=imp?null:await owner(req,db)
  if(!imp&&!u){if(req.method==='GET'&&op==='me')return res.json(null);deny(403,'Access denied')}
  if(req.method==='GET'&&op==='me')return res.json({email:u.email,unlocked:(await read(db,'publicSettings')).value?.unlocked===true})
  if(req.method==='POST'&&op==='toggle'){
   if(typeof b.unlocked!=='boolean')deny(400,'Invalid input')
   const old=await read(db,'publicSettings');if(!await write(db,'publicSettings',{unlocked:b.unlocked},old.tag))deny(409,'Try again')
   return res.json({unlocked:b.unlocked})
  }
  if(req.method==='GET'&&op==='list')return res.json((await read(db,'manifest')).value||[])
  if(req.method==='POST'&&op==='chunk'){
   const {id,n,data}=b;if(!validId(id)||!Number.isInteger(n)||n<0||n>=MAX_CHUNKS||typeof data!=='string'||data.length>Math.ceil(MAX/3)*4)deny(400,'Invalid chunk')
   const bytes=Buffer.from(data,'base64');if(bytes.length<1||bytes.length>MAX||bytes.toString('base64')!==data)deny(400,'Invalid payload')
   const path=chunkPath(id,n),old=await read(db,path)
   if(old.value!==null){if(old.value===data)return res.json({ok:true});deny(409,'Chunk already set')}
   if(!await write(db,path,data,old.tag))deny(409,'Try again');return res.json({ok:true})
  }
  if(req.method==='POST'&&op==='finish'){
   const {id,name,count,size,sha256}=b;if(!validId(id)||typeof name!=='string'||!name.trim()||name.length>240||/[\x00-\x1f]/.test(name)||!Number.isInteger(count)||count<1||count>MAX_CHUNKS||!Number.isInteger(size)||size<1||size>MAX*MAX_CHUNKS||!/^[a-f0-9]{64}$/.test(sha256))deny(400,'Invalid manifest')
   let bytes=0;const hash=crypto.createHash('sha256');
   // Sequential order to authenticate exact byte stream.
   for(let n=0;n<count;n++){const chunk=(await read(db,chunkPath(id,n))).value;if(!chunk)deny(400,'Incomplete upload');const bin=Buffer.from(chunk,'base64');bytes+=bin.length;hash.update(bin)}
   if(bytes!==size||hash.digest('hex')!==sha256)deny(400,'Checksum mismatch')
   const old=await read(db,'manifest'),list=old.value||[];
   if(list.some(x=>x.id===id))return res.json({ok:true})
   if(list.length>=2000)deny(400,'Archive item limit')
   list.push({id,name,size,count,sha256,created:new Date().toISOString()})
   if(!await write(db,'manifest',list,old.tag))deny(409,'Try again')
   return res.json({ok:true})
  }
  if(req.method==='GET'&&op==='download'){
   const {id,n}=req.query,index=Number(n);if(!validId(id)||!Number.isInteger(index)||index<0)deny(400,'Invalid request')
   const item=((await read(db,'manifest')).value||[]).find(x=>x.id===id)
   if(!item||index>=item.count)deny(404,'Not found')
   const data=(await read(db,chunkPath(id,index))).value;if(!data)deny(404,'Missing chunk')
   return res.json({data})
  }
  deny(404,'Not found')
 }catch(e){return res.status(e.status||503).json({message:e.status?e.message:'Service unavailable'})}
}
module.exports.isOwner=isOwner
