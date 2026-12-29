const crypto=require('node:crypto')
const connect=require('../lib/database')
const {OAuth2Client}=require('google-auth-library')
const GOOGLE_CLIENT='971947846929-as186hmb8lmv293t79fgf4lrhp215kka.apps.googleusercontent.com'
const google=new OAuth2Client(GOOGLE_CLIENT)
const ALLOWED=new Set((process.env.NOX_OWNER_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean))
const ORIGIN='https://noxeras.xyz', COOKIE='__Host-noxgoogle', CHALLENGE='__Host-noxchallenge', LIFE=432000, MAX=524288, MAX_CHUNKS=200
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{16,64}$/.test(id)
const deny=(status,msg)=>{throw Object.assign(new Error(msg),{status})}
const isOwner=u=>!!u&&u.email_verified===true&&ALLOWED.has(String(u.email||'').toLowerCase())&&typeof u.sub==='string'&&u.sub.length>0&&(u.iss==='https://accounts.google.com'||u.iss==='accounts.google.com')
function key(){const k=process.env.NOX_VAULT_KEY;if(!/^[a-f0-9]{64}$/.test(k||''))deny(503,'Kho lưu trữ chưa cấu hình');return Buffer.from(k,'hex')}
function encrypt(data,context){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv);c.setAAD(Buffer.from(context));const body=Buffer.concat([c.update(JSON.stringify(data)),c.final()]);return [iv,c.getAuthTag(),body].map(b=>b.toString('base64')).join('.')}
function decrypt(data,context){if(typeof data!=='string')return null;const [iv,tag,body]=data.split('.').map(x=>Buffer.from(x,'base64'));const c=crypto.createDecipheriv('aes-256-gcm',key(),iv);c.setAAD(Buffer.from(context));c.setAuthTag(tag);return JSON.parse(Buffer.concat([c.update(body),c.final()]).toString())}
async function read(db,path){const {value,tag}=await db.read(path);return {value:decrypt(value,path),tag}}
async function write(db,path,value,tag){return db.write(path,encrypt(value,path),tag)}
const cookie=(req,name=COOKIE)=>{const raw=req.headers.cookie||'';return raw.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)}
const cookieHeader=(name,s,n)=>name+'='+s+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+n
const setCookie=(res,s,n,name=COOKIE)=>res.setHeader('Set-Cookie',cookieHeader(name,s,n))
const random=()=>crypto.randomBytes(32).toString('hex')
const tokenPath=(kind,t)=>kind+'/'+crypto.createHash('sha256').update(t).digest('hex')
const validToken=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t)
async function verifyCaptcha(token){
 if(!process.env.TURNSTILE_SECRET_KEY)deny(503,'CAPTCHA chưa cấu hình')
 if(typeof token!=='string'||!token||token.length>2048)deny(400,'Cần xác minh CAPTCHA')
 const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:process.env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(8000)})
 const v=await r.json();if(!v.success||v.action!=='login'||v.hostname!=='noxeras.xyz')deny(403,'Xác minh không hợp lệ')
}
function importOK(req){const expected=process.env.NOX_LEGACY_IMPORT_SECRET,provided=req.headers['x-nox-legacy-import'];if(!expected||!Number.isFinite(Number(process.env.NOX_LEGACY_IMPORT_UNTIL))||Date.now()>=Number(process.env.NOX_LEGACY_IMPORT_UNTIL))return false;if(typeof provided!=='string'||provided.length!==expected.length)return false;const a=Buffer.from(provided),b=Buffer.from(expected);return a.length===b.length&&crypto.timingSafeEqual(a,b)}
async function owner(req,db){const s=cookie(req);if(!validToken(s))return null;const u=(await read(db,tokenPath('sessions',s))).value;return isOwner(u)&&u.expires>Date.now()?u:null}
const chunkPath=(id,n)=>'files/'+id+'/chunks/'+n
module.exports=async function(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const op=req.query.op
 try{
  if(req.method!=='GET'&&req.method!=='POST')deny(405,'Method not allowed')
  const b=req.body||{},imp=req.method==='POST'&&['chunk','finish','closeImport'].includes(op)&&importOK(req)
  if(req.method==='POST'&&!imp&&(req.headers.origin!==ORIGIN||req.headers['content-type']?.split(';')[0]!=='application/json'))deny(403,'Invalid origin')
  if(req.method==='GET'&&op==='public'){
   let unlocked=false;try{const db=await connect();unlocked=(await read(db,'publicSettings')).value?.unlocked===true}catch{}
   return res.json({unlocked})
  }
  if(req.method==='POST'&&op==='logout'){
   const s=cookie(req);if(validToken(s)){const db=await connect(),path=tokenPath('sessions',s),old=await read(db,path);if(old.value!==null&&!await write(db,path,null,old.tag))deny(409,'Try again')}
   setCookie(res,'',0);return res.json({ok:true})
  }
  if(req.method==='POST'&&op==='challenge'){
   await verifyCaptcha(b.token)
   const db=await connect(),nonce=random(),path=tokenPath('challenges',nonce),old=await read(db,path)
   if(old.value!==null||!await write(db,path,{expires:Date.now()+300000,used:false},old.tag))deny(409,'Try again')
   setCookie(res,nonce,300,CHALLENGE);return res.json({nonce})
  }
  if(req.method==='POST'&&op==='login'){
   if(typeof b.credential!=='string'||b.credential.length>8192)deny(400,'Google token missing')
   const nonce=cookie(req,CHALLENGE);if(!validToken(nonce))deny(403,'Vui lòng xác minh lại')
   const db=await connect(),challengePath=tokenPath('challenges',nonce),challenge=await read(db,challengePath)
   if(!challenge.value||challenge.value.used||challenge.value.expires<=Date.now())deny(403,'Vui lòng xác minh lại')
   const ticket=await google.verifyIdToken({idToken:b.credential,audience:GOOGLE_CLIENT}).catch(()=>null),u=ticket?.getPayload()
   if(!isOwner(u)||u.nonce!==nonce||!Number.isFinite(u.iat)||Date.now()/1000-u.iat>300||u.iat>Date.now()/1000+60)deny(403,'Tài khoản không được cấp quyền')
   if(!await write(db,challengePath,{used:true,expires:challenge.value.expires},challenge.tag))deny(403,'Vui lòng xác minh lại')
   const session=random(),path=tokenPath('sessions',session),old=await read(db,path)
   const profile={email:u.email.toLowerCase(),email_verified:true,sub:u.sub,iss:u.iss,expires:Date.now()+LIFE*1000}
   if(old.value!==null||!await write(db,path,profile,old.tag))deny(409,'Try again')
   res.setHeader('Set-Cookie',[cookieHeader(COOKIE,session,LIFE),cookieHeader(CHALLENGE,'',0)])
   return res.json({email:profile.email})
  }
  // No database work for anonymous protected requests.
  if(!imp&&!cookie(req)){
   if(req.method==='GET'&&op==='me')return res.json(null)
   deny(401,'Sign in required')
  }
  const db=await connect(),u=imp?null:await owner(req,db)
  if(imp){const ctl=await read(db,'legacyImportControl');if(ctl.value?.closed)deny(403,'Import closed');if(op==='closeImport'){if(!await write(db,'legacyImportControl',{closed:true,at:Date.now()},ctl.tag))deny(409,'Try again');return res.json({ok:true})}}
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
