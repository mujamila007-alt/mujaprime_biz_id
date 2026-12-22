import {createClient} from '@libsql/client/web'
import {OAuth2Client} from 'google-auth-library'
import {route} from './router.mjs'
const google=new OAuth2Client()
export default {
 fetch(request,env){
   return route(request,env,{
     async verify(idToken,audience){
       const ticket=await google.verifyIdToken({idToken,audience})
       return ticket.getPayload()
     },
     client(){
       if(!/^https:\/\/[a-z0-9-]+\.turso\.io$/.test(env.TURSO_URL)||!env.TURSO_READ_TOKEN)throw Error('Configuration')
       return createClient({url:env.TURSO_URL,authToken:env.TURSO_READ_TOKEN})
     }
   })
 }
}
