import {createClient} from '@libsql/client/web'
import {OAuth2Client} from 'google-auth-library'
import {route} from './router.mjs'
const google=new OAuth2Client()
export default {
 fetch(request,env,ctx){
   return route(request,env,{
     cache:globalThis.caches?.default,
     waitUntil:promise=>ctx.waitUntil(promise),
     async verify(idToken,audience){
       const ticket=await google.verifyIdToken({idToken,audience})
       return ticket.getPayload()
     },
     client(){
       if(env.TURSO_URL!=='https://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io'||!env.TURSO_READ_TOKEN)throw Error('Configuration')
       return createClient({url:env.TURSO_URL,authToken:env.TURSO_READ_TOKEN})
     }
   })
 }
}
