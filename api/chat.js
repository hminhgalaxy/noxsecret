const {cert,initializeApp}=require('firebase-admin/app')
const {getAuth}=require('firebase-admin/auth')
const {createCipheriv,createDecipheriv,createHmac,randomBytes,randomUUID}=require('node:crypto')
let auth,cred,base,key
const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id)
function seal(path,obj){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
 cipher.setAAD(Buffer.from(path))
 return Buffer.concat([iv,cipher.update(JSON.stringify(obj),'utf8'),cipher.final(),cipher.getAuthTag()]).toString('base64')
}
function open(path,val){
 const b=Buffer.from(val,'base64'),d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
 d.setAAD(Buffer.from(path));d.setAuthTag(b.subarray(-16))
 return JSON.parse(Buffer.concat([d.update(b.subarray(12,-16)),d.final()]).toString())
}
async function db(path,patch,limit){
 const token=await cred.getAccessToken().catch(()=>{throw Error('credential')})
 const response=await fetch(base+path+'.json'+(limit?'?orderBy=%22%24key%22&limitToLast='+limit:''),{
  method:patch?'PATCH':'GET',headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},
  body:patch?JSON.stringify(patch):undefined,signal:AbortSignal.timeout(6500)})
 if(!response.ok)throw Error('database'+response.status)
 return response.json().catch(()=>{throw Error('response')})
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 const fail=(s,code)=>res.status(s).json({code})
 try{
  if(!auth){
   const c=JSON.parse(process.env.FIREBASE_ADMIN_JSON)
   if(c.project_id!=='noxgalaxy-2cd71')throw Error('badConfig')
   cred=cert(c)
   const approved=url=>url.protocol==='https:'&&/[.](firebaseio[.]com|firebasedatabase[.]app)$/.test(url.hostname)
   let url
   try{url=new URL(process.env.FIREBASE_DATABASE_URL.trim())}catch{}
   if(!url||!approved(url)){
    const token=await cred.getAccessToken()
    const r=await fetch('https://firebasedatabase.googleapis.com/v1beta/projects/'+c.project_id+'/locations/-/instances',{headers:{Authorization:'Bearer '+token.access_token}})
    if(!r.ok)throw Error('database'+r.status)
    const items=(await r.json()).instances||[]
    const instance=items.find(x=>x.type==='DEFAULT_DATABASE'&&x.state==='ACTIVE')
    if(!instance)throw Error('noInstance')
    url=new URL(instance.databaseUrl)
    if(!approved(url))throw Error('badConfig')
   }
   base=url.origin+'/nxMessagesV1'
   key=createHmac('sha256',process.env.INVENTORY_KEY).update('Noxeras/chat/v1').digest()
   auth=getAuth(initializeApp({credential:cred},'messages'))
  }
  if(req.method==='GET'&&req.query?.op==='health'){
   await db('/health',null,1)
   return res.json({ready:true})
  }
  if(req.method!=='POST')return fail(405,'method')
  if(req.headers.origin!=='https://noxeras.xyz'||!req.headers['content-type']?.startsWith('application/json'))return fail(403,'origin')
  let token
  try{token=await auth.verifyIdToken((req.headers.authorization||'').replace(/^Bearer /,''),true)}catch{return fail(401,'auth')}
  const me=token.uid,{op,to,text}=req.body||{}
  if(!valid(me))return fail(403,'auth')
  const inbox=id=>'inbox/'+id
  async function rows(path,limit){
   const data=await db('/'+path,null,limit)
   return Object.entries(data||{}).map(([k,v])=>open(path+'/'+k,v)).sort((a,b)=>a.at-b.at)
  }
  if(op==='list')return res.json({rows:(await rows(inbox(me),250)).reverse().slice(0,60)})
  if(!valid(to)||to===me)return fail(400,'invalid')
  const peer=inbox(me)+'/'+to,thread='threads/'+[me,to].sort().join('~')
  if(op==='read')return res.json({rows:await rows(thread,80)})
  if(op!=='send'||typeof text!=='string'||!text.trim()||text.length>800)return fail(400,'invalid')
  if(!/^nxplayer_[a-z][a-z0-9_]{2,18}$/.test(to)){
   const prior=await db('/'+peer)
   if(!prior||open(peer,prior).uid!==to)return fail(403,'unknown')
  }
  const other=await auth.getUser(to)
  if(other.disabled)return fail(404,'unknown')
  const at=Date.now(),msg={from:me,at,text:text.trim()},stamp='last/'+me
  if(at-Number(await db('/'+stamp))<1200)return fail(429,'limit')
  const name=id=>id.startsWith('nxplayer_')?id.slice(9):'Người dùng '+id.slice(-5)
  const item=thread+'/'+at+'-'+randomUUID(),recipient=inbox(to)+'/'+me
  await db('',{[stamp]:at,[item]:seal(item,msg),[peer]:seal(peer,{...msg,uid:to,name:name(to)}),
   [recipient]:seal(recipient,{...msg,uid:me,name:name(me)})})
  return res.json({ok:true})
 }catch(e){if(req.method==='GET')return fail(503,['credential','badConfig','response','noInstance'].includes(e.message)?e.message:['ERR_INVALID_URL','ENOTFOUND','ECONNRESET'].includes(e.code||e.cause?.code)?'url':e.name==='TypeError'?'network':/^database[0-9]+$/.test(e.message)?e.message:(e.code==='ERR_INVALID_ARG_TYPE'?'config':e.name==='TimeoutError'?'timeout':'setup'));return e.code==='auth/user-not-found'?fail(404,'unknown'):fail(503,'offline')}
}
