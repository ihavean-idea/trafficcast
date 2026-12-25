// Firebase browser configuration identifies the app. No server credentials.
const config={
 apiKey:'AIzaSyB7pr9bVBFjYGncQX4OCjQj7tyCjVDQ24M',
 projectId:'trafficcast-69e28',
 authDomain:location.hostname==='trafficcast-ml.vercel.app' ? location.hostname : 'trafficcast-69e28.firebaseapp.com',
 appId:'1:1076407844286:web:c0888a3f5dd70d0230cdef'
}
const $=id=>document.getElementById(id)
const login=$('login'),notice=$('notice'),save=$('bookmark')
let key,article,items=[]
function paint(){
 save.disabled=!article
 save.textContent=items.includes(article)?'Remove article':'Save article'
 $('favorites').replaceChildren(...items.map(title=>{
  const button=document.createElement('button')
  button.textContent=title
  button.onclick=()=>{$('query').value=title;$('form').requestSubmit()}
  return button
 }))
}
window.addEventListener('article',e=>{article=e.detail;paint()})
save.onclick=()=>{
 if(!key||!article)return
 const next=items.includes(article)?items.filter(x=>x!==article):[article,...items]
 try{
  localStorage.setItem(key,JSON.stringify(next))
  items=next;paint();notice.textContent=''
 }catch{notice.textContent='Browser storage is unavailable.'}
}
async function connect(){
 const [{initializeApp},sdk]=await Promise.all([
  import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
  import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')
 ])
 const auth=sdk.getAuth(initializeApp(config))
 await sdk.setPersistence(auth,sdk.browserSessionPersistence)
 const pending='trafficcast:google-redirect'
 const returning=sessionStorage.getItem(pending)
 sessionStorage.removeItem(pending)
 try{
  const result=await sdk.getRedirectResult(auth)
  if(returning&&!result&&!auth.currentUser)notice.textContent='Sign-in was interrupted. Please try again.'
  if(result?.user&&returning){
   const {article:title}=JSON.parse(returning)
   if(title){
    $('query').value=title
    $('form').requestSubmit()
   }
  }
 }catch(error){
  notice.textContent='Google sign-in did not finish. '+(error.code||'Please try again.')
 }
 sdk.onAuthStateChanged(auth,user=>{
  key=user?'trafficcast:articles:'+user.uid:null
  $('library').hidden=!user
  $('identity').textContent=user?'Saved articles · '+(user.displayName||'My account'):''
  login.textContent=user?'Sign out':'Sign in with Google'
  login.disabled=false
  items=[]
  if(key)try{
   const data=JSON.parse(localStorage.getItem(key)||'[]')
   if(Array.isArray(data))items=data.filter(x=>typeof x==='string')
  }catch{notice.textContent='Could not load saved articles.'}
  paint()
 })
 login.onclick=async()=>{
  notice.textContent=''
  if(!auth.currentUser&&article===null&&!confirm('Signing in leaves this page. You will need to import your local CSV again. Continue?'))return
  login.disabled=true
  try{
   if(auth.currentUser){
    await sdk.signOut(auth)
   }else{
    sessionStorage.setItem(pending,JSON.stringify({article}))
    notice.textContent='Opening Google sign-in…'
    await sdk.signInWithRedirect(auth,new sdk.GoogleAuthProvider())
   }
  }catch(error){
   sessionStorage.removeItem(pending)
   notice.textContent='Could not complete sign-in. '+(error.code||'Please try again.')
  }finally{login.disabled=false}
 }
}
connect().catch(()=>{login.hidden=true;notice.textContent='Sign-in unavailable. Guest forecasts still work.'})
