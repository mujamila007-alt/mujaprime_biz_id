import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/mp-session.mjs'
const host='mujaprime-turso-preview-mujahiid.vercel.app'
test('proxy isolates production, rejects foreign origin and forwards canonical staging origin',async t=>{
 const saved={...process.env};const original=globalThis.fetch
 t.after(()=>{process.env=saved;globalThis.fetch=original})
 Object.assign(process.env,{VERCEL_ENV:'preview',VERCEL_PROJECT_ID:'prj_rbGJx0LYZCwA3OY164sTrRrpDBYx',MP_D1_MEMBER_AUTH_URL:'https://mujaprime-member-auth-staging.mujaprime-backup.workers.dev',MP_D1_MEMBER_AUTH_TOKEN:'fixture'})
 let calls=0
 globalThis.fetch=async(url,init)=>{calls++;assert.equal(init.headers.get('origin'),'https://'+host);assert.equal(init.headers.get('x-mp-bridge-token'),'fixture');assert.equal(init.redirect,'error');return new Response('{"ok":false}',{status:401})}
 async function call(method,headers){const res={headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(v){this.body=v;return this},send(v){this.body=v;return this}};await handler({method,headers},res);return res}
 process.env.VERCEL_ENV='production';assert.equal((await call('GET',{host})).code,404)
 process.env.VERCEL_ENV='preview';assert.equal((await call('POST',{host,origin:'https://foreign.example'})).code,403)
 assert.equal((await call('GET',{host:'foreign.example'})).code,404)
 assert.equal(calls,0)
 const r=await call('GET',{host});assert.equal(r.code,401);assert.equal(r.headers['Cache-Control'],'private, no-store');assert.equal(calls,1)
 assert.equal((await call('POST',{host:'mujaprime-turso-staging-abc-mujahiid.vercel.app',origin:'https://mujaprime-turso-staging-abc-mujahiid.vercel.app'})).code,401)
 assert.equal(calls,2)
})
