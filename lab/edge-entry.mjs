// Private Cloudflare entry point. D1 allowlisting remains mandatory.
import {jwtVerify,createRemoteJWKSet} from 'jose'
import worker from './preview-worker.mjs'
import {googleVerifier} from './google-contract.mjs'

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'),{timeoutDuration:3000,cacheMaxAge:300000})
export function edgeVerifier(resolveKey=keys){
 return googleVerifier({async verifyIdToken({idToken,audience}){
  let payload
  try{
   const result=await jwtVerify(idToken,resolveKey,{
    algorithms:['RS256'],audience,issuer:['accounts.google.com','https://accounts.google.com'],
    maxTokenAge:'10m',requiredClaims:['sub','iat','exp']
   })
   if(!result.protectedHeader.kid)throw Error('Rejected')
   payload=result.payload
  }catch(e){
   if(['ERR_JWKS_TIMEOUT','ERR_JOSE_GENERIC','ERR_JWKS_INVALID'].includes(e.code)||e instanceof TypeError)
    throw Object.assign(Error('Key service unavailable'),{response:{status:503}})
   throw e
  }
  return {getPayload:()=>payload}
 }})
}
const verify=edgeVerifier()
export default {
 fetch(request,env){
  if(env.MP_GOOGLE_VERIFIER) return worker.fetch(request,env)
  const binding={fetch:(url,init)=>verify(new Request(url,init),env)}
  return worker.fetch(request,{MP_PREVIEW_DB:env.MP_PREVIEW_DB,MP_SCOPE:env.MP_SCOPE,
   MP_GOOGLE_CLIENT_ID:env.MP_GOOGLE_CLIENT_ID,MP_VERCEL_BRIDGE_TOKEN:env.MP_VERCEL_BRIDGE_TOKEN,
   MP_FIREBASE_PROJECT_ID:env.MP_FIREBASE_PROJECT_ID,MP_GOOGLE_VERIFIER:binding})
 }
}
