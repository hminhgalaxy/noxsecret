import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'
import {getAuth,signInWithCredential,signInWithPopup,GoogleAuthProvider,signInWithEmailAndPassword,sendPasswordResetEmail,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'
const config={
  apiKey: "AIzaSyDNGa1YNLJk1n5C_cxCqsGlx7_hP7DjetA",
  authDomain: "noxgalaxy-2cd71.firebaseapp.com",
  projectId: "noxgalaxy-2cd71",
  appId: "1:632801709671:web:d239eb4bc8e0f7acab4ec2",
}
const slots=[0,1,2].map(i=>getAuth(initializeApp(config,'noxeras-game-'+i)))
const provider=new GoogleAuthProvider()
provider.setCustomParameters({prompt:'select_account'})
for(const a of slots)a.languageCode='vi'
export async function connect(changed){
 await Promise.all(slots.map(a=>a.authStateReady()))
 for(const a of slots)onAuthStateChanged(a,changed)
}
export const user=i=>slots[i]?.currentUser
export const logout=i=>signOut(slots[i])
export const reset=email=>sendPasswordResetEmail(slots[0],email)
export async function player(op,name,extra={}){
 const response=await fetch('/api/player',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,name,...extra})})
 const data=await response.json()
 if(!response.ok)throw Object.assign(Error(),{code:'player/'+data.code})
 return data
}
export async function login(i,method,data={}){
 const auth=slots[i]
 if(auth.currentUser)throw Error('occupied')
 let credential
 if(method==='google'){
  credential=data.credential?await signInWithCredential(auth,GoogleAuthProvider.credential(data.credential)):await signInWithPopup(auth,provider)
 }else{
  const name=(data.name||data.email).trim()
  const useID=!name.includes('@')
  let email=name
  if(useID){
   const result=method==='register'?await player('create',name,{password:data.password}):await player('resolve',name,{token:data.token})
   email=result.email
  }else await player('verify','',{token:data.token})
  credential=await signInWithEmailAndPassword(auth,email,data.password)
  if(useID&&credential.user.uid!=='nxplayer_'+name.toLowerCase()){
   await signOut(auth);throw Object.assign(Error(),{code:'auth/invalid-credential'})
  }
 }
 const other=slots.findIndex((a,k)=>k!==i&&a.currentUser?.uid===credential.user.uid)
 if(other!==-1){await signOut(auth);return {i:other}}
 return {i}
}
