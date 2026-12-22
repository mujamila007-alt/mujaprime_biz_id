import {test} from 'node:test'
import assert from 'node:assert/strict'
import {route} from '../edge/router.mjs'
test('cache only serves public product images, ignores credentials and tolerates cache failure',async()=>{
 const path='/media/products/'+'3'.repeat(64)+'.webp'
 let reads=0,hit,lookups=0,job
 const env={MP_SCOPE:'production',PUBLIC_MEDIA:{get:async()=>{
   reads++
   return {body:'public',httpMetadata:{contentType:'image/webp'},httpEtag:'"v1"'}
 }}}
 const deps={waitUntil:p=>{job=p},cache:{
   match:async key=>{lookups++;assert.equal(key.headers.has('Cookie'),false);return hit?.clone()},
   put:async(key,res)=>{assert.equal(key.headers.has('Authorization'),false);hit=res}
 }}
 const get=(suffix,method='GET')=>route(new Request('https://www.mujaprime.biz.id'+suffix,{
   method,headers:{Cookie:'private=1',Authorization:'Bearer fake'}
 }),env,deps)
 for(const bad of ['/media/receipts/abc',path+'?id=1','/api/db','/api/mp-session'])await get(bad)
 assert.equal(lookups,0)
 assert.equal(await (await get(path)).text(),'public')
 await job
 assert.ok(hit)
 assert.equal(await (await get(path,'HEAD')).text(),'')
 assert.equal(await (await get(path)).text(),'public')
 assert.equal(reads,1)
 deps.cache.match=async()=>{throw Error('cache offline')}
 assert.equal((await get(path)).status,200)
 assert.equal(reads,2)
})
