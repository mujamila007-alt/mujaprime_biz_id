import {initializeApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {googleVerifier} from '../lab/google-verifier.mjs'

const google=googleVerifier()
const projectId='mujaprime-cadangan'
const domain=projectId+'.firebaseapp.com'
const host='mujaprime-turso-staging.vercel.app'
const allowedHost=value=>value===host||/^mujaprime-turso-staging-[a-z0-9]+-mujahiid\\.vercel\\.app$/.test(value||'')
const project='prj_rbGJx0LYZCwA3OY164sTrRrpDBYx'
let auth
async function clientConfig(env){
 const base={authDomain:domain,projectId}
 if(env.MP_FIREBASE_WEB_API_KEY)return {...base,apiKey:env.MP_FIREBASE_WEB_API_KEY}
 const response=await fetch('https://'+domain+'/__/firebase/init.json',{redirect:'error',signal:AbortSignal.timeout(5000)})
 if(!response.ok)throw Error('config')
 const config=await response.json()
 if(config.projectId!==projectId||config.authDomain!==domain||!config.apiKey)throw Error('config')
 return {...base,apiKey:config.apiKey}
}
// Diagnostic only. Neither credentials nor a member session are returned.
export function checkHandler({env=process.env,config=clientConfig,verifyGoogle=google,
 verifyFirebase=token=>(auth??=getAuth(initializeApp({projectId},'mp-check'))).verifyIdToken(token)}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  const reply=(status,code)=>res.status(status).json({code})
  if(env.VERCEL_ENV!=='preview'||env.VERCEL_PROJECT_ID!==project||env.MP_STAGING_PROJECT_ID!==project||env.FIREBASE_AUTH_EMULATOR_HOST)return reply(404,'disabled')
  const audience=env.MP_GOOGLE_CLIENT_ID
  if(!/^672908560670-[a-z0-9_-]+\.apps\.googleusercontent\.com$/.test(audience))return reply(503,'audience')
  if(req.method==='GET'){
   try{
    const web=await config(env)
    if(allowedHost(req.headers.host)&&req.headers['x-mp-web']==='config'&&req.headers['sec-fetch-site']==='same-origin')return res.status(200).json(web)
    return reply(200,'ready')
   }catch{return reply(503,'web-config')}
  }
  if(req.method!=='POST')return reply(405,'method')
  if(!allowedHost(req.headers.host)||req.headers.origin!=='https://'+req.headers.host||req.headers['sec-fetch-site']!=='same-origin')return reply(403,'origin')
  if(req.headers['content-type']!=='application/json')return reply(415,'type')
  const {gis,firebase}=req.body||{}
  if(![gis,firebase].every(x=>typeof x==='string'&&x.length<=8000&&/^[\w-]+\.[\w-]+\.[\w-]+$/.test(x)))return reply(401,'credentials')
  try{
   const ticket=await verifyGoogle(new Request('https://verifier.internal/google',{method:'POST',headers:{authorization:'Bearer '+gis}}),
    {MP_SCOPE:'staging',MP_FIREBASE_PROJECT_ID:projectId,MP_GOOGLE_CLIENT_ID:audience})
   if(!ticket.ok)return reply(ticket.status===503?503:401,'google')
   const google=await ticket.json()
   const claims=await verifyFirebase(firebase)
   const subs=claims.firebase?.identities?.['google.com']
   const now=Math.floor(Date.now()/1000)
   if(claims.aud!==projectId||claims.iss!=='https://securetoken.google.com/'+projectId||
      !claims.uid||claims.sub!==claims.uid||claims.email_verified!==true||
      !Number.isSafeInteger(claims.auth_time)||claims.auth_time>now||now-claims.auth_time>300||
      claims.firebase?.sign_in_provider!=='google.com'||!Array.isArray(subs)||subs.length!==1||
      !google.sub||google.sub!==subs[0])return reply(401,'mismatch')
   return reply(200,'identity-verified')
  }catch{return reply(401,'verification')}
 }
}
export default checkHandler()
