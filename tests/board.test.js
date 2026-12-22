
const test=require('node:test')
const assert=require('node:assert/strict')
const {handler,challenge}=require('../lib/board')
const origin='https://noxeras.xyz'
const valid={title:'Bài viết mới',topic:'ai',body:'Một bài viết mẫu dành cho kiểm thử.',cover:0}
function setup(){
 const map=new Map()
 const auth={
  async verifySessionCookie(uid){if(uid==='expired')throw Error();return {uid,name:'Minh'}},
  async verifyIdToken(provider){return {uid:'writer',firebase:{sign_in_provider:provider},email_verified:true,auth_time:Date.now()/1000}},
  async createSessionCookie(){return 'example'}
 }
 const db={auth,async read(k){
  if(k==='posts')return {value:Object.fromEntries([...map].filter(([key,v])=>key.startsWith('posts/')&&v).map(([,v])=>[v.id,v]))}
  return {value:map.get(k)??null,tag:JSON.stringify(map.get(k)??null)}
 },async write(k,v,tag){
  if(tag==='null_etag'?!!map.get(k):JSON.stringify(map.get(k)??null)!==tag)return false
  map.set(k,v);return true
 }}
 const api=handler(async()=>db,async token=>{if(token!=='ok')throw Object.assign(Error(),{http:403})})
 return async (op,uid,body={},id,site=origin)=>{
  const headers={}
  const res={code:200,setHeader(k,v){headers[k]=v},status(n){this.code=n;return this},json(value){return {value,code:this.code,headers}}}
  return api({method:['article','list','me'].includes(op)?'GET':'POST',query:{op,id},body,cookies:{'__Host-noxnews':uid},headers:{origin:site,'content-type':'application/json'}},res)
 }
}
test('login requires Turnstile and a Google identity, logout expires the cookie',async()=>{
 const req=setup()
 assert.equal((await req('login',null,{credential:'google.com'})).code,403)
 assert.equal((await req('login',null,{credential:'password',token:'ok'})).code,401)
 const session=await req('login',null,{credential:'google.com',token:'ok'})
 assert.match(session.headers['Set-Cookie'],/HttpOnly; Secure/)
 assert.match((await req('logout')).headers['Set-Cookie'],/Max-Age=0/)
})
test('origin, validation and expired sessions',async()=>{
 const req=setup()
 assert.equal((await req('create',null,valid)).code,401)
 assert.equal((await req('create','expired',valid)).code,401)
 assert.equal((await req('create','u',valid,null,'https://example.org')).code,403)
 assert.equal((await req('create','u',{...valid,topic:'x'})).code,400)
 assert.equal((await req('article',null,null,'../limits')).code,404)
})
test('public reads, owner edits, conflict detection, spam and deletion',async()=>{
 const req=setup()
 const {value:p}=await req('create','u',{...valid,owner:'other',author:'other'})
 assert.equal(p.author,'Minh')
 assert.ok(!('owner' in p))
 assert.equal((await req('create','u',valid)).code,429)
 assert.deepEqual((await req('list')).value.posts,[p])
 assert.deepEqual((await req('article',null,null,p.id)).value,p)
 const edit={...valid,version:p.created,title:'Tiêu đề đã sửa'}
 assert.equal((await req('edit','other',edit,p.id)).code,403)
 assert.equal((await req('delete','other',edit,p.id)).code,403)
 assert.equal((await req('edit','u',{...edit,version:1},p.id)).code,409)
 const updated=await req('edit','u',edit,p.id)
 assert.equal(updated.value.title,edit.title)
 assert.equal((await req('delete','u',{version:updated.value.updated},p.id)).code,200)
 assert.equal((await req('article',null,null,p.id)).code,404)
})
test('challenge checks action and hostname',async t=>{
 process.env.TURNSTILE_SECRET_KEY='unit-test'
 let verdict={success:true,hostname:'example.org',action:'login'}
 t.mock.method(global,'fetch',async()=>({json:async()=>verdict}))
 await assert.rejects(challenge('ok'),{http:403})
 verdict.hostname='noxeras.xyz'
 verdict.action='other'
 await assert.rejects(challenge('ok'),{http:403})
 verdict.action='login'
 await challenge('ok')
})

