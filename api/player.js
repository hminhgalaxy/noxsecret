const {randomUUID}=require('node:crypto')
const {cert,initializeApp}=require('firebase-admin/app')
const {getAuth}=require('firebase-admin/auth')
let auth
const allowed=name=>typeof name==='string'&&/^[A-Za-z][A-Za-z0-9_]{2,18}$/.test(name)&&!name.includes('__')&&!name.endsWith('_')&&!/^(?:admin|support|noxeras|moderator|system)(?:_|$)/i.test(name)
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 const fail=(status,code)=>res.status(status).json({code})
 if(req.method==='GET'&&req.query?.op==='health'){try{if(!auth){const c=JSON.parse(process.env.FIREBASE_ADMIN_JSON);if(c.project_id!=='noxgalaxy-2cd71')throw Error();auth=getAuth(initializeApp({credential:cert(c)}))}await auth.getUser('nxplayer_!probe')}catch(e){if(e.code==='auth/user-not-found'&&process.env.TURNSTILE_SECRET_KEY)return res.json({ready:true})}return fail(503,'unavailable')}
 if(req.method!=='POST')return fail(405,'method')
 if(req.headers.origin!=='https://noxeras.xyz'||!req.headers['content-type']?.startsWith('application/json'))return fail(403,'origin')
 const {op,name,password,token}=req.body||{}
 const publisher=typeof name==='string'&&/^noxeras$/i.test(name)
 if(publisher&&op==='check')return res.json({available:false})
 if(!['check','create','resolve','verify'].includes(op))return fail(400,'invalid')
 if(op!=='verify'&&!(publisher&&op==='resolve')&&!allowed(name))return fail(400,'invalid')
 if(op==='create'&&name.includes('_'))return fail(400,'invalid')
 try{
  if(op==='resolve'||op==='verify'){
   if(!token||typeof token!=='string'||token.length>2048)return fail(400,'challenge')
   const check=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:process.env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(8000)})
   const verdict=await check.json()
   if(!verdict.success||verdict.hostname!=='noxeras.xyz'||verdict.action!=='login')return fail(403,'challenge')
   if(op==='verify')return res.json({verified:true})
  }
  const uid='nxplayer_'+name.toLowerCase()
  if(!auth){
   const credentials=JSON.parse(process.env.FIREBASE_ADMIN_JSON)
   if(credentials.project_id!=='noxgalaxy-2cd71')throw Error()
   auth=getAuth(initializeApp({credential:cert(credentials)}))
  }
  if(op==='create'){
   if(typeof password!=='string'||password.length<8||password.length>128)return fail(400,'weak')
   // The unique Firebase UID reserves the handle atomically. No recovery mailbox.
   const email=randomUUID()+'@players.noxeras.invalid'
   await auth.createUser({uid,displayName:name,email,password})
   return res.status(201).json({email})
  }
  const account=await auth.getUser(uid)
  if(publisher&&account.customClaims?.publisher!==true)return fail(404,'unknown')
  if(op==='check')return res.json({available:false})
  if(!/^[0-9a-f-]{36}@players\.noxeras\.invalid$/.test(account.email||''))return fail(404,'unknown')
  return res.json({email:account.email})
 }catch(e){
  if(e.code==='auth/user-not-found')return op==='check'?res.json({available:true}):fail(404,'unknown')
  if(e.code==='auth/uid-already-exists')return fail(409,'taken')
  if(e.code==='auth/invalid-password')return fail(400,'weak')
  if(e.code==='auth/too-many-requests')return fail(429,'limit')
  return fail(503,'unavailable')
 }
}
