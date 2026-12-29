const {cert,initializeApp}=require('firebase-admin/app')
const {getAuth}=require('firebase-admin/auth')
let services
async function init(){
 const c=JSON.parse(process.env.FIREBASE_ADMIN_JSON)
 if(c.project_id!=='noxgalaxy-2cd71')throw Error('config')
 const cred=cert(c)
 async function request(url,options={}){
   const token=await cred.getAccessToken()
   const result=await fetch(url,{...options,headers:{
     Authorization:'Bearer '+token.access_token,'Content-Type':'application/json',...options.headers
   },signal:AbortSignal.timeout(8000)})
   if(!result.ok && result.status!==412)throw Error('database-'+result.status)
   return result
 }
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
 const root=url.origin+'/nxPrivateVaultV1/'
 const auth=getAuth(initializeApp({credential:cred},'vault'))
 return {
   auth,
   async read(path,query=''){
     const r=await request(root+path+'.json'+query,{headers:query?{}:{'X-Firebase-ETag':'true'}})
     return {value:await r.json(),tag:r.headers.get('etag')}
   },
   async write(path,data,tag){
     if(!tag)throw Error('missing-etag')
     const r=await request(root+path+'.json',{method:'PUT',headers:{'if-match':tag},body:JSON.stringify(data)})
     return r.ok
   }
 }
}
module.exports=()=>services??=init().catch(e=>{services=null;throw e})
