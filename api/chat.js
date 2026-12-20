const {cert,initializeApp}=require('firebase-admin/app')
const {getAuth}=require('firebase-admin/auth')
const {createCipheriv,createDecipheriv,createHmac,randomBytes,randomUUID}=require('node:crypto')
let auth,cred,base,key
const displayCache=new Map()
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
   if(!auth)auth=getAuth(initializeApp({credential:cred},'messages'))
  }
  if(req.method==='GET'&&req.query?.op==='health'){
   await db('/health',null,1)
   return res.json({ready:true})
  }
  if(req.method!=='POST')return fail(405,'method')
  if(req.headers.origin!=='https://noxeras.xyz'||!req.headers['content-type']?.startsWith('application/json'))return fail(403,'origin')
  let token
  try{token=await auth.verifyIdToken((req.headers.authorization||'').replace(/^Bearer /,''),true)}catch{return fail(401,'auth')}
  const me=token.uid,{op,text}=req.body||{}
  let to=req.body?.to
  if(!valid(me))return fail(403,'auth')
  const inbox=id=>'inbox/'+id
  async function rows(path,limit){
   const data=await db('/'+path,null,limit)
   return Object.entries(data||{}).map(([k,v])=>open(path+'/'+k,v)).sort((a,b)=>a.at-b.at)
  }
  const name=id=>id.startsWith('nxplayer_')?id.slice(9):'g-'+createHmac('sha256',key).update(id).digest('hex').slice(0,12)
  const friends=id=>'friends/'+id
  // Profile data belongs to the authenticated user. Public IDs remain immutable.
  const getRecord=async path=>{
   const v=await db('/'+path)
   return v?open(path,v):null
  }
  const self='profiles/'+me
  const isFriend=async id=>(await getRecord(friends(me)+'/'+id))?.state==='friend'
  const prefPath=uid=>'preferences/'+uid
  const prefs=async uid=>(await getRecord(prefPath(uid)))||{}
  const ban=(a,b)=>'blocks/'+a+'/'+b
  const blocked=async uid=>(await Promise.all([getRecord(ban(me,uid)),getRecord(ban(uid,me))])).some(Boolean)
  const permitted=async(uid,feature)=>{
   const [a,b,deny]=await Promise.all([prefs(me),prefs(uid),blocked(uid)])
   return !deny&&a[feature]!==false&&b[feature]!==false
  }
  if(op==='preferences'||op==='preference'){
   const values=await prefs(me)
   if(op==='preference'){
    if(!['discover','invites','messages','groups','follow','showBio','alertFriend','alertChat','alertGroup','preview'].includes(to)||typeof text!=='boolean')return fail(400,'invalid')
    values[to]=text
    const path=prefPath(me)
    await db('',{[path]:seal(path,values)})
   }
   const p=await getRecord(self)
   return res.json({rows:{values,id:name(me),display:p?.display||'',since:token.auth_time||null}})
  }
  if(op==='signoutAll'){
   if(!token.auth_time||Date.now()/1000-token.auth_time>300)return fail(403,'reauth')
   await auth.revokeRefreshTokens(me)
   return res.json({ok:true})
  }
  if(op==='blocked')return res.json({rows:await rows('blocks/'+me,500)})
  if(op==='block'||op==='unblock'){
   if(!valid(to)||to===me)return fail(400,'invalid')
   const path=ban(me,to)
   if(op==='unblock'){await db('',{[path]:null});return res.json({ok:true})}
   if(!(await getRecord(friends(me)+'/'+to))&&!(await getRecord(inbox(me)+'/'+to)))return fail(403,'unknown')
   const patch={[path]:seal(path,{uid:to,name:name(to),at:Date.now()})}
   for(const k of ['friends','fans','watch']){
    patch[k+'/'+me+'/'+to]=null
    patch[k+'/'+to+'/'+me]=null
   }
   await db('',patch)
   return res.json({ok:true})
  }
  async function named(list){
   const people=list.slice(0,40)
   for(let i=0;i<people.length;i+=8)await Promise.all(people.slice(i,i+8).map(async p=>{
    if(!valid(p.uid))return
    const prior=displayCache.get(p.uid)
    if(prior&&prior.until>Date.now()){p.display=prior.value;return}
    p.display=(await getRecord('profiles/'+p.uid))?.display||p.name
    if(displayCache.size>=512)displayCache.delete(displayCache.keys().next().value)
    displayCache.set(p.uid,{value:p.display,until:Date.now()+45000})
   }))
   return list
  }
  if(op==='profile'||op==='edit'){
   const owner=op==='profile'&&to?to:me
   if(!valid(owner)||owner!==me&&!await isFriend(owner))return fail(403,'friendsOnly')
   const path='profiles/'+owner
   const p=await getRecord(path)||{}
   if(op==='edit'){
    if(typeof text!=='string')return fail(400,'invalid')
    const value=text.trim().normalize('NFC')
    if(to==='display'){
     if(!/^[\p{L}\p{M}0-9 ]{2,20}$/u.test(value)||owner!=='nxplayer_noxeras'&&/^(noxeras|admin|support|moderator|system)$/i.test(value.replaceAll(' ','')))return fail(400,'display')
     if(p.display&&value!==p.display&&Date.now()-p.changed<604800000)return fail(409,'week')
     if(value!==p.display)p.changed=Date.now()
    }else if(to!=='bio'||value.length>160)return fail(400,'invalid')
    p[to]=value
    await db('',{[self]:seal(path,p)})
    displayCache.delete(me)
   }
   if(owner!==me&&(await prefs(owner)).showBio===false)delete p.bio
   const [contacts,followers,following]=await Promise.all([rows(friends(owner),500),rows('fans/'+owner,500),rows('watch/'+owner,500)])
   return res.json({rows:{...p,id:name(owner),count:contacts.filter(x=>x.state==='friend').length,followers:followers.length,following:following.length,watched:followers.some(x=>x.uid===me)}})
  }
  if(op==='follow'||op==='unfollow'){
   if(!valid(to)||to===me||op==='follow'&&!await isFriend(to))return fail(403,'friendsOnly')
   if(op==='follow'&&(await prefs(to)).follow===false)return fail(403,'private')
   const a='fans/'+to+'/'+me,b='watch/'+me+'/'+to,at=Date.now()
   await db('',{[a]:op==='follow'?seal(a,{uid:me,name:name(me),at}):null,[b]:op==='follow'?seal(b,{uid:to,name:name(to),at}):null})
   return res.json({ok:true})
  }
  if(op==='fans'||op==='watch')return res.json({rows:await rows(op+'/'+me,500)})
  // Room invitations are restricted to existing friendships. Never trust a client membership list on read or send.
  const rooms=id=>'spaces/'+id
  if(op==='rooms')return res.json({rows:(await rows(rooms(me),100)).reverse()})
  if(op==='start'){
   if(!Array.isArray(to)||to.length>5||new Set(to).size!==to.length||to.some(x=>!valid(x)||x===me)||!['party','community','group'].includes(text?.kind)||typeof text.title!=='string'||!text.title.trim()||text.title.length>42||(!to.length&&text.kind!=='community'))return fail(400,'invalid')
   if(!(await Promise.all(to.map(isFriend))).every(Boolean))return fail(403,'friendsOnly')
   if((await prefs(me)).groups===false||!(await Promise.all(to.map(uid=>permitted(uid,'groups')))).every(Boolean))return fail(403,'private')
   const at=Date.now(),id=randomUUID(),members=[me,...to],path='spacesMeta/'+id
   if(at-Number(await db('/created/'+me))<5000)return fail(429,'limit')
   const room={id,title:text.title.trim(),kind:text.kind,at,owner:me,members}
   const patch={[path]:seal(path,room),['created/'+me]:at}
   for(const uid of members){
    const k=rooms(uid)+'/'+id
    patch[k]=seal(k,room)
   }
   await db('',patch);return res.json({rows:room})
  }
  if(['roomRead','roomSend','leave','extend'].includes(op)){
   if(!valid(to))return fail(400,'invalid')
   const path='spacesMeta/'+to,room=await getRecord(path)
   if(!room?.members.includes(me))return fail(403,'room')
   const log='spaceLog/'+to
   if(op==='roomRead')return res.json({rows:await rows(log,80)})
   const patch={}
   if(op==='leave'){
    room.members=room.members.filter(x=>x!==me)
    if(room.owner===me)room.owner=room.members[0]||null
    patch[rooms(me)+'/'+to]=null
    if(!room.members.length)patch[log]=null
   }else if(op==='extend'){
    if(room.owner!==me||!valid(text)||room.members.includes(text)||room.members.length>=6||!await isFriend(text))return fail(403,'room')
    if(!await permitted(text,'groups'))return fail(403,'private')
    room.members.push(text)
   }else{
    if(typeof text!=='string'||text.length>800||!text.trim())return fail(400,'invalid')
    const at=Date.now(),item=log+'/'+at+'-'+randomUUID()
    if(at-Number(await db('/last/'+me))<1200)return fail(429,'limit')
    patch['last/'+me]=at
    patch[item]=seal(item,{from:me,name:name(me),text:text.trim(),at})
    await db('',patch)
    return res.json({ok:true})
   }
   patch[path]=room.members.length?seal(path,room):null
   for(const uid of room.members){
    const dest=rooms(uid)+'/'+to
    patch[dest]=seal(dest,room)
   }
   await db('',patch);return res.json({rows:room})
  }
  if(op==='friends'){
   const id=name(me)
   if(id.startsWith('g-')){
    const target='handles/'+id
    if(!await db('/'+target))await db('',{[target]:seal(target,me)})
   }
   const [p,people]=await Promise.all([getRecord(self),rows(friends(me),500)])
   return res.json({rows:{id,display:p?.display||'',people:await named(people.reverse())}})
  }
  if(op==='find'){
   if(typeof to!=='string')return fail(400,'invalid')
   const q=to.toLowerCase()
   if(/^g-[a-f0-9]{12}$/.test(q)){
    const target='handles/'+q,record=await db('/'+target)
    if(!record)return fail(404,'unknown')
    to=open(target,record)
   }else if(/^[a-z][a-z0-9_]{2,18}$/.test(q))to='nxplayer_'+q
   else return fail(400,'invalid')
   if(to===me)return fail(400,'self')
   if(!valid(to)||(await auth.getUser(to)).disabled)return fail(404,'unknown')
   const path=friends(me)+'/'+to,entry=await db('/'+path)
   if(await blocked(to)||(!entry&&(await prefs(to)).discover===false))return fail(404,'unknown')
   const hit=entry?open(path,entry):{uid:to,name:name(to),state:'new'}
   return res.json({rows:(await named([hit]))[0]})
  }
  if(op==='list'){
   const [items,excluded]=await Promise.all([rows(inbox(me),250),rows('blocks/'+me,500)])
   return res.json({rows:await named(items.reverse().filter(p=>!excluded.some(b=>b.uid===p.uid)).slice(0,60))})
  }
  if(!valid(to)||to===me)return fail(400,'invalid')
  const peer=inbox(me)+'/'+to,thread='threads/'+[me,to].sort().join('~')
  const mine=friends(me)+'/'+to,theirs=friends(to)+'/'+me
  const record=await db('/'+mine)
  const state=record?open(mine,record).state:'new'
  if(['invite','accept','remove'].includes(op)){
   const at=Date.now()
   if(op!=='remove'&&await blocked(to))return fail(403,'private')
   if(op==='remove'){
    if(state==='new')return fail(409,'changed')
    await db('',{[mine]:null,[theirs]:null,['fans/'+me+'/'+to]:null,['fans/'+to+'/'+me]:null,['watch/'+me+'/'+to]:null,['watch/'+to+'/'+me]:null})
   }else{
    const invite=op==='invite'
    if(state!==(invite?'new':'incoming'))return fail(409,'changed')
    if(invite){
     const config=await prefs(to)
     if(config.invites===false||config.discover===false)return fail(403,'private')
     if(!to.startsWith('nxplayer_')){
      const path='handles/'+name(to),v=await db('/'+path)
      if(!v||open(path,v)!==to)return fail(404,'unknown')
     }
     if((await auth.getUser(to)).disabled)return fail(404,'unknown')
     if(at-Number(await db('/invited/'+me))<2000)return fail(429,'limit')
    }
    const pair=(path,uid,status)=>seal(path,{uid,name:name(uid),state:invite?status:'friend',at})
    await db('',{[mine]:pair(mine,to,'sent'),[theirs]:pair(theirs,me,'incoming'),...invite?{['invited/'+me]:at}:{}})
   }
   return res.json({ok:true})
  }
  if(op==='read')return res.json({rows:await rows(thread,80)})
  if(state!=='friend')return fail(403,'friendsOnly')
  if(op!=='send'||typeof text!=='string'||!text.trim()||text.length>800)return fail(400,'invalid')
  if(!await permitted(to,'messages'))return fail(403,'private')
  const other=await auth.getUser(to)
  if(other.disabled)return fail(404,'unknown')
  const at=Date.now(),msg={from:me,at,text:text.trim()},stamp='last/'+me
  if(at-Number(await db('/'+stamp))<1200)return fail(429,'limit')
  const item=thread+'/'+at+'-'+randomUUID(),recipient=inbox(to)+'/'+me
  await db('',{[stamp]:at,[item]:seal(item,msg),[peer]:seal(peer,{...msg,uid:to,name:name(to)}),
   [recipient]:seal(recipient,{...msg,uid:me,name:name(me)})})
  return res.json({ok:true})
 }catch(e){return e.code==='auth/user-not-found'?fail(404,'unknown'):fail(503,'offline')}
}
