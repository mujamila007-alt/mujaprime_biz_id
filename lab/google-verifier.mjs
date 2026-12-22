// Private service contract only. Do not publish as a public route.
// Use a dedicated client from the approved sandbox, never the storefront client.
import {OAuth2Client} from 'google-auth-library'
const client=new OAuth2Client()
export function googleVerifier(verifier=client){
 return async(request,env)=>{
  const reply=(status,value={ok:false})=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}})
  if(request.url!=='https://verifier.internal/google')return reply(404)
  if(request.method!=='POST')return reply(405)
  const audience=env.MP_GOOGLE_CLIENT_ID
  if(env.MP_SCOPE!=='staging'||env.MP_FIREBASE_PROJECT_ID!=='mujaprime-cadangan'||
     typeof audience!=='string'||!/^672908560670-[a-z0-9_-]+\.apps\.googleusercontent\.com$/.test(audience))return reply(503)
  const auth=request.headers.get('authorization')||''
  if(auth.length>8192||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth))return reply(401)
  try{
   const ticket=await verifier.verifyIdToken({idToken:auth.slice(7),audience})
   const c=ticket.getPayload()
   if(!c||c.aud!==audience||(c.azp!==undefined&&c.azp!==audience)||
      !['https://accounts.google.com','accounts.google.com'].includes(c.iss)||
      typeof c.sub!=='string'||!c.sub.trim()||c.sub.length>255||
      c.email_verified!==true||!Number.isSafeInteger(c.exp)||c.exp<=Date.now()/1000)return reply(401)
   return reply(200,{sub:c.sub,iss:c.iss,aud:c.aud,exp:c.exp,email_verified:true})
  }catch(e){
   return reply(e?.response?.status>=500||e?.code==='ETIMEDOUT'||e?.code==='ENOTFOUND'?503:401)
  }
 }
}
export default {fetch:googleVerifier()}
