import test from 'node:test'
import assert from 'node:assert/strict'
import {route} from '../edge/router.mjs'
import {readFileSync} from 'node:fs'
const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url)))
const origin='https://www.mujaprime.biz.id'
const get=path=>route(new Request(origin+path),{MP_SCOPE:'production',ASSETS:{fetch:()=>new Response('asset')}},{})
test('legacy storefront deep links and asset policies are preserved',async()=>{
 for(const r of config.redirects){
   const res=await get(r.source+'?id=sku&group=abc')
   assert.equal(res.status,308)
   assert.equal(res.headers.get('Location'),origin+r.destination+'?id=sku&group=abc')
 }
 for(const p of config.headers.filter(x=>!x.source.includes('('))){
   const res=await get(p.source)
   for(const h of p.headers)assert.equal(res.headers.get(h.key),h.value)
 }
 assert.equal((await get('/')).headers.get('Referrer-Policy'),'strict-origin-when-cross-origin')
 assert.equal((await get('/api/db')).headers.get('Cache-Control'),'private, no-store')
 for(const path of ['/operations/backup.mpb','/demo/index.html','/lab/schema.sql','/.env','/tests/fixture.js'])
   assert.equal((await get(path)).status,404)
})
