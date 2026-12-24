import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/recovery-customer-audit.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
test('customer audit is admin-only and returns aggregate counts',async()=>{
 const origin='https://mujaprime-biz-id.pages.dev',env={AUTH_SECRET:'test-only-secret-at-least-24-characters',TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'fake'};
 const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];
 const run=(c)=>onRequest({request:new Request(origin+'/api/recovery-customer-audit',{headers:{Cookie:c}}),env});
 const original=globalThis.fetch;let calls=0;
 try{globalThis.fetch=async(url,opts)=>{calls++;const requests=JSON.parse(opts.body).requests;for(const r of requests.filter(r=>r.type==='execute'))assert.match(r.stmt.sql,/^SELECT /);return Response.json({results:[685,0,0,0,0,685].map(n=>({type:'ok',response:{result:{rows:[[{type:'integer',value:String(n)}]]}}})).concat({type:'ok'})});};
 assert.equal((await run('')).status,401);assert.equal(calls,0);
 const res=await run(cookie);assert.equal(res.status,200);const d=await res.json();assert.equal(d.customers,685);assert.equal(d.ownershipVerified,false);assert.equal(d.checkoutEnabled,false);
 }finally{globalThis.fetch=original;}
});
