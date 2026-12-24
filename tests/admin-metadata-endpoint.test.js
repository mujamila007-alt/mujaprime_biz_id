import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/recovery-product-metadata.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
test('metadata endpoint fails closed before network',async()=>{
 const origin='https://mujaprime-biz-id.pages.dev',env={AUTH_SECRET:'test-only-secret-at-least-24-characters'};
 const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];
 const headers={Origin:origin,'X-MP-Admin-Edit':'1',Cookie:cookie,'Content-Type':'application/json'};
 const run=(h,e=env,body={id:'p1',patch:{discount:10}})=>onRequest({request:new Request(origin+'/api/recovery-product-metadata',{method:'POST',headers:h,body:JSON.stringify(body)}),env:e});
 assert.equal((await run({...headers,Origin:'https://evil.example'})).status,403);
 assert.equal((await run({...headers,Cookie:''})).status,401);
 assert.equal((await run(headers)).status,503);
 assert.equal((await run(headers,{...env,MP_ADMIN_METADATA_WRITE_ENABLED:'true'},{id:'p1',patch:{points:99}})).status,400);
});

test('metadata endpoint confirms commit and rejects failed batch',async()=>{
 const origin='https://mujaprime-biz-id.pages.dev',env={AUTH_SECRET:'test-only-secret-at-least-24-characters',MP_ADMIN_METADATA_WRITE_ENABLED:'true',TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'fake'};
 const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];
 const run=()=>onRequest({request:new Request(origin+'/api/recovery-product-metadata',{method:'POST',headers:{Origin:origin,'X-MP-Admin-Edit':'1',Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({id:'p1',patch:{discount:10}})}),env});
 const original=globalThis.fetch;let fail=false;
 try{globalThis.fetch=async(url,opts)=>{assert.equal(opts.redirect,'manual');const steps=JSON.parse(opts.body).requests[0].batch.steps;const commit=steps.findIndex(s=>s.stmt.sql==='COMMIT');assert.ok(commit>0);const step_results=steps.map((s,i)=>i===steps.length-1||fail&&i===commit?null:{rows:[]});return Response.json({results:[{type:'ok',response:{result:{step_results,step_errors:steps.map((s,i)=>fail&&i===1?{message:'failure'}:null)}}},{type:'ok'}]});};assert.equal((await run()).status,200);fail=true;assert.equal((await run()).status,503);}finally{globalThis.fetch=original;}
});
