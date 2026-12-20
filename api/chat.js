const {cert,initializeApp}=require('firebase-admin/app')
const {getAuth}=require('firebase-admin/auth')
const {getFirestore}=require('firebase-admin/firestore')
let auth,db
const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id)
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 const fail=(s,code)=>res.status(s).json({code})
 try{
  if(!db){
   const c=JSON.parse(process.env.FIREBASE_ADMIN_JSON)
   if(c.project_id!=='noxgalaxy-2cd71')throw Error()
   const app=initializeApp({credential:cert(c),projectId:c.project_id},'messages')
   auth=getAuth(app);db=getFirestore(app)
  }
  const users=db.collection('nxChatV1')
  if(req.method==='GET'&&req.query?.op==='health'){
   await users.doc('health').get()
   return res.json({ready:true})
  }
  if(req.method!=='POST')return fail(405,'method')
  if(req.headers.origin!=='https://noxeras.xyz'||!req.headers['content-type']?.startsWith('application/json'))return fail(403,'origin')
  let token
  try{token=await auth.verifyIdToken((req.headers.authorization||'').replace(/^Bearer /,''),true)}catch{return fail(401,'auth')}
  const me=token.uid,{op,to,text}=req.body||{}
  if(!valid(me))return fail(403,'auth')
  const inbox=id=>users.doc(id).collection('inbox')
  if(op==='list'){
   const rows=await inbox(me).orderBy('at','desc').limit(60).get()
   return res.json({rows:rows.docs.map(d=>({...d.data(),uid:d.id}))})
  }
  if(!valid(to)||to===me)return fail(400,'invalid')
  const peer=inbox(me).doc(to)
  const thread=db.collection('nxThreadsV1').doc([me,to].sort().join('.')).collection('messages')
  if(op==='read'){
   const messages=await thread.orderBy('at','desc').limit(80).get()
   return res.json({rows:messages.docs.map(d=>d.data()).reverse()})
  }
  if(op!=='send'||typeof text!=='string'||!text.trim()||text.length>800)return fail(400,'invalid')
  if(!/^nxplayer_[a-z][a-z0-9_]{2,18}$/.test(to)&&!(await peer.get()).exists)return fail(403,'unknown')
  const other=await auth.getUser(to)
  if(other.disabled)return fail(404,'unknown')
  const at=Date.now(),msg={from:me,at,text:text.trim()}
  const name=u=>u.uid.startsWith('nxplayer_')?u.uid.slice(9):'Người dùng '+u.uid.slice(-5)
  const sent=await db.runTransaction(async tx=>{
   const user=users.doc(me)
   if(at-((await tx.get(user)).data()?.last||0)<1200)return false
   tx.set(user,{last:at},{merge:true})
   tx.set(thread.doc(),msg)
   tx.set(peer,{...msg,name:name(other)})
   tx.set(inbox(to).doc(me),{...msg,name:name(token)})
   return true
  })
  if(!sent)return fail(429,'limit')
  return res.json({ok:true})
 }catch(e){return e.code==='auth/user-not-found'?fail(404,'unknown'):fail(503,'offline')}
}
