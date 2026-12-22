import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from './preview-worker.mjs'

test('Private staging worker checks service binding, audience, issuer and active D1 member',async t=>{
 const d=new DatabaseSync(':memory:')
 t.after(()=>d.close())
 d.exec(readFileSync(new URL('./preview-d1.sql',import.meta.url),'utf8'))
 const db={prepare(sql){
  const stmt=d.prepare(sql)
  return {bind:(...args)=>({first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})})}
 }}
 const origin='https://mujaprime-turso-preview-mujahiid.vercel.app'
 const env={MP_PREVIEW_DB:db,MP_SCOPE:'staging',MP_VERCEL_BRIDGE_TOKEN:'fixture-bridge'}
 const call=(method,cookie='')=>worker.fetch(new Request(origin+'/api/mp-session',{
  method,headers:{origin,cookie,'x-mp-bridge-token':'fixture-bridge',authorization:'Bearer fixture'}
 }),env)
 assert.equal((await call('POST')).status,503)
 const claims={iss:'accounts.google.com',aud:'wrong',sub:'sub1',email_verified:true,exp:Math.floor(Date.now()/1000)+600}
 env.MP_GOOGLE_CLIENT_ID='fixture'
 env.MP_GOOGLE_VERIFIER={fetch:async()=>Response.json(claims)}
 d.exec("INSERT INTO mp_preview_members VALUES('fixture','sub1',1)")
 assert.equal((await call('POST')).status,401)
 claims.aud='fixture'
 claims.iss='other'
 assert.equal((await call('POST')).status,401)
 claims.iss='accounts.google.com'
 const res=await call('POST')
 assert.equal(res.status,200)
 const cookie=res.headers.get('set-cookie').split(';')[0]
 assert.equal((await call('GET',cookie)).status,200)
 d.exec('UPDATE mp_preview_members SET active=0')
 assert.equal((await call('GET',cookie)).status,401)
 assert.equal((await call('POST')).status,401)
 env.MP_SCOPE='other'
 assert.equal((await call('GET',cookie)).status,503)
})

test('D1 blocks stale issuance, reactivation, reassignment and reinsertion of members',t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 const schema=readFileSync(new URL('./preview-d1.sql',import.meta.url),'utf8')
 db.exec(schema)
 db.exec(schema)
 const issue=db.prepare("INSERT INTO mp_preview_sessions(digest,user_id,google_sub,expires) VALUES(?,'fixture','sub1',unixepoch()+120)")
 const active=()=>db.prepare('SELECT count(*) n FROM mp_preview_sessions WHERE revoked=0').get().n
 assert.throws(()=>issue.run('orphan'),/Unbound/)
 db.exec("INSERT INTO mp_preview_members VALUES('fixture','sub1',1)")
 issue.run('first')
 db.exec('UPDATE mp_preview_members SET active=1')
 assert.equal(active(),1)
 db.exec('UPDATE mp_preview_members SET active=0')
 assert.throws(()=>issue.run('disabled'),/Unbound/)
 db.exec('UPDATE mp_preview_members SET active=1')
 assert.equal(active(),0)
 issue.run('second')
 db.exec("UPDATE mp_preview_members SET google_sub='sub2'")
 assert.throws(()=>issue.run('stale'),/Unbound/)
 db.exec("UPDATE mp_preview_members SET google_sub='sub1'")
 assert.equal(active(),0)
 issue.run('third')
 db.exec("DELETE FROM mp_preview_members WHERE user_id='fixture'; INSERT INTO mp_preview_members VALUES('fixture','sub1',1)")
 assert.equal(active(),0)
})

test('private Worker isolates verifier outages without exposing tokens or opening D1',async()=>{
 const origin='https://mujaprime-turso-preview-mujahiid.vercel.app'
 let reads=0,guarded=0
 const db={prepare(){reads++;throw Error('unexpected read')}}
 let calls=0
 const verifier={async fetch(url,init){
  calls++
  assert.equal(url,'https://verifier.internal/google')
  assert.equal(init.redirect,'error')
  assert.ok(init.signal instanceof AbortSignal)
  guarded++
  if(calls===1)throw new DOMException('timeout','TimeoutError')
  return new Response('unavailable',{status:503})
 }}
 const env={MP_SCOPE:'staging',MP_VERCEL_BRIDGE_TOKEN:'fixture-bridge',MP_PREVIEW_DB:db,MP_GOOGLE_CLIENT_ID:'test',MP_GOOGLE_VERIFIER:verifier}
 for(let i=0;i<2;i++){
  const res=await worker.fetch(new Request(origin+'/api/mp-session',{
   method:'POST',headers:{origin,'x-mp-bridge-token':'fixture-bridge',authorization:'Bearer fixture'}
  }),env)
  assert.equal(res.status,503)
  assert.equal(res.headers.get('cache-control'),'private, no-store')
  assert.equal(res.headers.get('set-cookie'),null)
  assert.deepEqual(await res.json(),{ok:false})
 }
 assert.equal(calls,2)
 assert.equal(guarded,2)
 assert.equal(reads,0)
})

 test('bridge fails closed before database access',async()=>{
 const env={MP_SCOPE:'staging',MP_PREVIEW_DB:{prepare(){throw Error('unexpected DB access')}}}
 const call=token=>worker.fetch(new Request('https://mujaprime-turso-preview-mujahiid.vercel.app/api/mp-session',{headers:token?{'x-mp-bridge-token':token}:{}}),env)
 assert.equal((await (await call()).json()).code,'bridge-secret')
 env.MP_VERCEL_BRIDGE_TOKEN='fixture-bridge'
 assert.equal((await call()).status,403)
 assert.equal((await call('wrong')).status,403)
 assert.equal((await call('fixture-bridge')).status,401)
 })
