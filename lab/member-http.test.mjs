import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {memberHandler} from './member-http.mjs'
import {schema} from './d1-session.mjs'

const origin='https://mujaprime-turso-preview-mujahiid.vercel.app'
const post={origin,authorization:'Bearer fixture'}
test('HTTP session lifecycle, access boundaries, revocation and D1 interruption',async t=>{
  const sql=new DatabaseSync(':memory:')
  t.after(()=>sql.close())
  sql.exec(schema)
  let online=true, active=true, clock=1000
  const db={prepare(query){
    if(!online) throw Error('fixture failure')
    const q=sql.prepare(query)
    return {bind:(...args)=>({first:()=>q.get(...args),run:()=>({meta:q.run(...args)})})}
  }}
  const handle=memberHandler({db,now:()=>clock,
    verifyGoogle:async token=>token==='fixture'?{email_verified:true,sub:'abc',exp:1200}:null,
    resolveActive:async (p,s)=>active&&p==='google'&&s==='abc'?'user-test':null})
  async function call(method,headers,status,path='/api/mp-session'){
    const res=await handle(new Request(origin+path,{method,headers}))
    assert.equal(res.status,status)
    assert.equal(res.headers.get('cache-control'),'private, no-store')
    assert.doesNotMatch(await res.text(),/fixture|user-test|abc|[0-9a-f]{64}/)
    return res.headers.get('set-cookie')
  }
  await call('GET',{},401)
  await call('POST',{...post,origin:'https://other.invalid'},403)
  await call('POST',{...post,authorization:'Bearer invalid'},401)
  await call('POST',post,404,'/api/mp-session?secret=bad')
  const result=await call('POST',post,200)
  assert.match(result,/^__Host-mp-preview=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=200$/)
  const cookie=result.split(';')[0]
  await call('GET',{cookie},200)
  await call('GET',{cookie},404,'/api/admin')
  await call('GET',{cookie:cookie+'; '+cookie},400)
  await call('GET',{cookie,'sec-fetch-site':'cross-site'},403)
  active=false
  await call('GET',{cookie},401)
  active=true
  online=false
  await call('GET',{cookie},503)
  online=true
  const next=(await call('POST',{...post,cookie},200)).split(';')[0]
  await call('GET',{cookie},401)
  await call('DELETE',{cookie:next},403)
  assert.match(await call('DELETE',{origin,cookie:next},200),/Max-Age=0/)
  await call('GET',{cookie:next},401)
  const last=(await call('POST',post,200)).split(';')[0]
  clock=1200
  await call('GET',{cookie:last},401)
})
