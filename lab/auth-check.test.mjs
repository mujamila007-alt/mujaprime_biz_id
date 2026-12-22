import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkHandler} from '../api/mp-auth-check.mjs'
const host='mujaprime-turso-preview-mujahiid.vercel.app'
const id='prj_rbGJx0LYZCwA3OY164sTrRrpDBYx'
const env={VERCEL_ENV:'preview',VERCEL_PROJECT_ID:id,MP_STAGING_PROJECT_ID:id,MP_GOOGLE_CLIENT_ID:'672908560670-test.apps.googleusercontent.com'}
const headers={host,origin:'https://'+host,'sec-fetch-site':'same-origin','content-type':'application/json'}
const project='mujaprime-cadangan'
const claims={uid:'test',sub:'test',aud:project,iss:'https://securetoken.google.com/'+project,auth_time:Math.floor(Date.now()/1000),email_verified:true,firebase:{sign_in_provider:'google.com',identities:{'google.com':['abc']}}}
const invoke=async(req={},opts={})=>{
 const fn=checkHandler({env,config:async()=>({projectId:project}),verifyGoogle:async()=>Response.json({sub:'abc'}),verifyFirebase:async()=>claims,...opts})
 const res={setHeader(k,v){assert.notEqual(k,'Set-Cookie');if(k==='Cache-Control')assert.equal(v,'private, no-store')},status(n){this.n=n;return this},json(x){return [this.n,x]}}
 return fn({method:'POST',headers,body:{gis:'a.b.c',firebase:'d.e.f'},...req},res)
}
test('diagnostic confined to protected staging; no session or identifiers',async()=>{
 assert.deepEqual(await invoke(),[200,{code:'identity-verified'}])
 for(const e of [{VERCEL_ENV:'production'},{VERCEL_PROJECT_ID:'wrong'},{FIREBASE_AUTH_EMULATOR_HOST:'localhost'}])assert.equal((await invoke({},{env:{...env,...e}}))[0],404)
 assert.equal((await invoke({headers:{...headers,origin:'https://wrong.invalid'}}))[0],403)
 assert.equal((await invoke({body:{}}))[0],401)
 assert.deepEqual(await invoke({method:'GET'}),[200,{code:'ready'}])
 assert.equal((await invoke({method:'GET'},{config:async()=>{throw Error()}}))[0],503)
})
test('fresh Firebase identity must match verified Google subject',async()=>{
 for(const patch of [{aud:'wrong'},{iss:'wrong'},{email_verified:false},{auth_time:1},{firebase:{sign_in_provider:'password'}},{firebase:{sign_in_provider:'google.com',identities:{'google.com':['other']}}}])
 assert.equal((await invoke({},{verifyFirebase:async()=>({...claims,...patch})}))[0],401)
 assert.equal((await invoke({},{verifyGoogle:async()=>new Response(null,{status:503})}))[0],503)
 assert.equal((await invoke({},{verifyFirebase:async()=>{throw Error('denied')}}))[0],401)
})

import {initializeApp,deleteApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {OAuth2Client} from 'google-auth-library'
import {googleVerifier} from './google-verifier.mjs'
import {generateKeyPairSync,sign} from 'node:crypto'
test('signed Google and Firebase fixtures pass real SDK checks and reject mismatched subjects',async t=>{
 const issue=()=>{
  const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
  const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
  const iat=Math.floor(Date.now()/1000)
  return {key:publicKey.export({type:'spki',format:'pem'}),jwt(payload){
   const input=enc({kid:'local',alg:'RS256',typ:'JWT'})+'.'+enc({iat,exp:iat+600,...payload})
   return input+'.'+sign('RSA-SHA256',Buffer.from(input),privateKey).toString('base64url')
  }}
 }
 const google=issue(),firebase=issue(),sdk=new OAuth2Client()
 const app=initializeApp({projectId:project},'local-fixture')
 t.after(()=>deleteApp(app))
 const verifier=getAuth(app)
 t.mock.method(sdk,'getFederatedSignonCertsAsync',async()=>({certs:{local:google.key}}))
 t.mock.method(verifier.idTokenVerifier.signatureVerifier.keyFetcher,'fetchPublicKeys',async()=>({local:firebase.key}))
 const options={verifyGoogle:googleVerifier(sdk),verifyFirebase:token=>verifier.verifyIdToken(token)}
 const gis=google.jwt({iss:'accounts.google.com',aud:env.MP_GOOGLE_CLIENT_ID,sub:'abc',email_verified:true})
 const run=token=>invoke({body:{gis,firebase:token}},options)
 assert.deepEqual(await run(firebase.jwt(claims)),[200,{code:'identity-verified'}])
 for(const bad of [google.jwt(claims),firebase.jwt({...claims,aud:'other'}),firebase.jwt({...claims,exp:1}),firebase.jwt({...claims,firebase:{sign_in_provider:'google.com',identities:{'google.com':['different']}}})])
  assert.equal((await run(bad))[0],401)
})
