import test from 'node:test'
import assert from 'node:assert/strict'
import {googleVerifier} from './google-verifier.mjs'
import {adminReport} from './admin-sandbox.mjs'
import {open,migrate} from './migrate.mjs'
import {setup} from './sandbox.mjs'
import sample from './sample.json' with {type:'json'}

test('private verifier pins sandbox client and returns only required claims',async()=>{
 const aud='672908560670-fixture.apps.googleusercontent.com'
 const cfg={MP_SCOPE:'staging',MP_FIREBASE_PROJECT_ID:'mujaprime-cadangan',MP_GOOGLE_CLIENT_ID:aud}
 const call=(patch={},env=cfg)=>googleVerifier({verifyIdToken:async ({audience})=>{
  assert.equal(audience,aud)
  return {getPayload:()=>({sub:'abc',aud,exp:Math.floor(Date.now()/1000)+600,iss:'accounts.google.com',email_verified:true,email:'fixture@example.invalid',...patch})}
 }})(new Request('https://verifier.internal/google',{method:'POST',headers:{authorization:'Bearer a.b.c'}}),env)
 const ok=await call()
 assert.equal(ok.status,200)
 assert.equal(ok.headers.get('cache-control'),'private, no-store')
 assert.equal((await ok.json()).email,undefined)
 for(const patch of [{aud:'other'},{iss:'other'},{azp:'bad'},{exp:0},{email_verified:false},{sub:''}])assert.equal((await call(patch)).status,401)
 for(const patch of [{MP_SCOPE:'production'},{MP_GOOGLE_CLIENT_ID:'123-other.apps.googleusercontent.com'}])assert.equal((await call({},{...cfg,...patch})).status,503)
})
test('admin report requires verified subject, sandbox session and server allowlist',async t=>{
 const db=open()
 t.after(()=>db.close())
 migrate(db,sample);setup(db)
 db.exec("INSERT INTO identities VALUES('google','testsub','u')")
 const origin='https://mujaprime-turso-preview-mujahiid.vercel.app'
 const cookie='__Host-mp-preview='+'a'.repeat(64)
 const row={user_id:'u',google_sub:'testsub',expires:Math.floor(Date.now()/1000)+60,revoked:false,scope:'sandbox'}
 const options={adminIds:['u'],verify:async()=>({sub:'testsub',email_verified:true}),lookup:async()=>row}
 const call=(headers={},opts={})=>adminReport(db,{...options,...opts})(new Request(origin+'/api/mp-sandbox/report',{headers:{authorization:'Bearer test',cookie,'sec-fetch-site':'same-origin',...headers}}))
 const res=await call()
 assert.equal(res.status,200)
 assert.equal(res.headers.get('cache-control'),'private, no-store')
 assert.deepEqual(await res.json(),{paid:0,total:0,queued:0})
 assert.equal((await call({'x-role':'admin'},{adminIds:[]})).status,403)
 assert.equal((await call({cookie:cookie+'; '+cookie})).status,401)
 assert.equal((await call({'sec-fetch-site':'cross-site'})).status,403)
 assert.equal((await call({},{lookup:async()=>{throw Error('unavailable')}})).status,503)
 row.revoked=true
 assert.equal((await call()).status,401)
})

import {generateKeyPairSync,sign} from 'node:crypto'
import {OAuth2Client} from 'google-auth-library'
import worker from './preview-worker.mjs'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
test('local signed GIS fixture through private verifier, Worker and session revocation',async t=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
 const verifier=new OAuth2Client()
 verifier.getFederatedSignonCertsAsync=async()=>({certs:{fixture:publicKey.export({format:'pem',type:'spki'})}})
 const aud='672908560670-fixture.apps.googleusercontent.com'
 const iat=Math.floor(Date.now()/1000)
 const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
 const data=encode({alg:'RS256',kid:'fixture'})+'.'+encode({sub:'testsub',iss:'accounts.google.com',aud,iat,exp:iat+600,email_verified:true})
 const token=data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')
 const sql=new DatabaseSync(':memory:')
 t.after(()=>sql.close())
 sql.exec(readFileSync(new URL('./preview-d1.sql',import.meta.url),'utf8'))
 sql.exec("INSERT INTO mp_preview_members VALUES('u','testsub',1)")
 const env={MP_SCOPE:'staging',MP_FIREBASE_PROJECT_ID:'mujaprime-cadangan',MP_GOOGLE_CLIENT_ID:aud,
  MP_GOOGLE_VERIFIER:{fetch:(url,init)=>googleVerifier(verifier)(new Request(url,init),env)},
  MP_PREVIEW_DB:{prepare(query){
   const st=sql.prepare(query)
   return {bind:(...args)=>({first:()=>st.get(...args),run:()=>({meta:st.run(...args)})})}
  }}}
 const origin='https://mujaprime-turso-preview-mujahiid.vercel.app'
 const call=(method,headers)=>worker.fetch(new Request(origin+'/api/mp-session',{method,headers:{origin,...headers}}),env)
 assert.equal((await call('POST',{authorization:'Bearer '+token+'bad'})).status,401)
 const res=await call('POST',{authorization:'Bearer '+token})
 assert.equal(res.status,200)
 const cookie=res.headers.get('set-cookie').split(';')[0]
 assert.equal((await call('GET',{cookie})).status,200)
 assert.equal((await call('DELETE',{cookie})).status,200)
 assert.equal((await call('GET',{cookie})).status,401)
})
