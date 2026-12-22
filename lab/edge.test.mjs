import test from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync,sign} from 'node:crypto'
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
test('assembled private Worker pins Google JWKS, audience and D1 membership',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'mp-edge-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const files=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('edge-files.mjs',import.meta.url))]))
 writeFileSync(join(dir,'package.json'),'{"type":"module"}')
 for(const [name,src] of Object.entries(files)){
  mkdirSync(dirname(join(dir,name)),{recursive:true})
  writeFileSync(join(dir,name),src)
 }
 const {default:worker}=await import(pathToFileURL(join(dir,'edge-entry.mjs')))
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
 let fetches=0,lookups=0
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs')
  assert.equal(opts.redirect,'manual')
  fetches++
  return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256'}]})
 })
 const origin='https://mujaprime-turso-preview-mujahiid.vercel.app'
 const aud='672908560670-onlytest.apps.googleusercontent.com'
 const env={MP_SCOPE:'staging',MP_FIREBASE_PROJECT_ID:'mujaprime-cadangan',MP_GOOGLE_CLIENT_ID:aud,
  MP_PREVIEW_DB:{prepare:()=>({bind:()=>({first:()=>++lookups===1?null:{user_id:'fixture'},run:()=>({meta:{changes:1}})})})}}
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
 const iat=Math.floor(Date.now()/1000)
 const login=(patch={},suffix='')=>{
  const msg=enc({alg:'RS256',kid:'fixture'})+'.'+enc({aud,iss:'https://accounts.google.com',iat,exp:iat+3600,sub:'fixture',email_verified:true,...patch})
  const token=msg+'.'+sign('RSA-SHA256',Buffer.from(msg),privateKey).toString('base64url')+suffix
  return worker.fetch(new Request(origin+'/api/mp-session',{method:'POST',headers:{origin,authorization:'Bearer '+token}}),env)
 }
 for(const patch of [{aud:'wrong'},{exp:iat-1},{iat:iat-650},{email_verified:false},{azp:'other'}])assert.equal((await login(patch)).status,401)
 assert.equal((await login({},'bad')).status,401)
 assert.equal(lookups,0)
 assert.equal((await login()).status,401)
 const accepted=await login()
 assert.equal(accepted.status,200)
 assert.match(accepted.headers.get('set-cookie'),/HttpOnly/)
 assert.equal(fetches,1)
})
