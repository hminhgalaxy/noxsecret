import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'
import {getAuth,createUserWithEmailAndPassword,updateProfile,signInWithPopup,GoogleAuthProvider,signInWithEmailAndPassword,sendPasswordResetEmail,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'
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
export async function login(i,method,data){
 const auth=slots[i]
 if(auth.currentUser)throw Error('occupied')
 let credential
 if(method==='google')credential=await signInWithPopup(auth,provider)
 else if(method==='register'){
  credential=await createUserWithEmailAndPassword(auth,data.email,data.password)
  try{await updateProfile(credential.user,{displayName:data.name})}
  catch{return {i,profileFailed:true}}
 }else credential=await signInWithEmailAndPassword(auth,data.email,data.password)
 const other=slots.findIndex((a,k)=>k!==i&&a.currentUser?.uid===credential.user.uid)
 if(other!==-1){await signOut(auth);return {i:other}}
 return {i}
}
