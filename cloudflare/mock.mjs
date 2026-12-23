import fs from 'node:fs'
import assert from 'node:assert/strict'
import {timingSafeEqual} from 'node:crypto'
globalThis.crypto.subtle.timingSafeEqual=timingSafeEqual
const source=fs.readFileSync('cloudflare.mjs','utf8').replace('let access;', 'let access={value:"test",expires:Infinity};')
const worker=(await import("data:text/javascript;base64,"+Buffer.from(source).toString('base64'))).default
const env={FIREBASE_SERVICE_ACCOUNT_JSON:'test',DB:{prepare(sql){assert.match(sql,/^SELECT COUNT/);return {bind:()=>({first:async()=>({n:2})})}}},IMAGES:{head:()=>null,get:async()=>({json:()=>({imageUrl:'/test.webp'})})}}
let calls=0;
globalThis.fetch=async (url,args)=>{
 calls++
 assert.ok(url.endsWith('documents:runQuery'))
 const query=JSON.parse(args.body).structuredQuery
 const name=query.from[0].collectionId;
 assert.ok(['settings','products'].includes(name))
 return Response.json([{document:{name:'projects/demo/databases/(default)/documents/'+name+'/test',fields:{price:{integerValue:'10000'},secret:{stringValue:'omit'},status:{stringValue:'active'},name:{stringValue:'Produk'}}}}])
}
const call=async (p,method='GET')=>worker.fetch(new Request('https://www.mujaprime.biz.id'+p,{method}),env,{})
let r=await call('/api/health');const data=await r.json();console.log(data);assert.equal(data.ok,true)
r=await call('/api/db?catalog=home')
let catalog=await r.json(); console.log(catalog);assert.equal(catalog.products[0].price,10000);assert.equal(catalog.products[0].secret,undefined);assert.equal(catalog.products[0].imageUrl,'/test.webp')
for(const p of ['/api/db','/api/auth/login','/payment/','/admin.html'])assert.ok((await call(p,'POST')).status>=400)
assert.equal(calls,2);console.log('PASS')