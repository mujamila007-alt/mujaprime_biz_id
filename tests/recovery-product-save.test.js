import test from 'node:test';
import assert from 'node:assert/strict';
import {validateEdit,onRequest} from '../functions/api/recovery-product-save.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
const origin='https://mujaprime-biz-id.pages.dev';
const env={AUTH_SECRET:'test-only-secret-at-least-24-characters'};
const good={id:'p1',name:'Product',price:100,stock:2};
test('strict field allowlist and numeric validation',()=>{assert.deepEqual(validateEdit(good),good);for(const v of [{...good,points:1},{...good,price:-1},{...good,stock:1.2},{...good,id:"x' OR 1=1"},{...good,name:'<img>'}])assert.throws(()=>validateEdit(v));});
test('origin, auth and disabled flag fail closed',async()=>{const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];const run=(headers)=>onRequest({request:new Request(origin+'/api/recovery-product-save',{method:'POST',headers,body:JSON.stringify(good)}),env});assert.equal((await run({Origin:'https://evil.example','X-MP-Admin-Edit':'1',Cookie:cookie})).status,403);assert.equal((await run({Origin:origin,'X-MP-Admin-Edit':'1'})).status,401);assert.equal((await run({Origin:origin,'X-MP-Admin-Edit':'1',Cookie:cookie})).status,503);});

test('mock transport: only parameterized product update, no customer writes',async()=>{
 const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];
 const enabled={...env,MP_ADMIN_PRODUCT_WRITE_ENABLED:'true',TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'fake-test-token'};
 const original=globalThis.fetch;let calls=0;let row={id:'p1',name:'Old',price:50,stock:1};const customer={points:99};
 try{
 globalThis.fetch=async(url,options)=>{calls++;assert.equal(url,'https://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io/v2/pipeline');const q=JSON.parse(options.body).requests;assert.equal(q.length,2);assert.equal(q[0].stmt.sql,'UPDATE products SET name=?,price=?,stock=? WHERE id=? RETURNING id');assert.equal(q[1].type,'close');const [name,price,stock,id]=q[0].stmt.args.map(a=>a.value);assert.equal(id,'p1');row={id,name,price:Number(price),stock:Number(stock)};return Response.json({results:[{type:'ok',response:{result:{rows:[[{value:id}]]}}},{type:'ok'}]});};
 const run=(v)=>onRequest({request:new Request(origin+'/api/recovery-product-save',{method:'POST',headers:{Origin:origin,'X-MP-Admin-Edit':'1',Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(v)}),env:enabled});
 assert.equal((await run({...good,price:-1})).status,400);assert.equal(calls,0);assert.equal((await run(good)).status,200);assert.deepEqual(row,good);assert.equal(customer.points,99);assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
