import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/recovery-image-admin.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
test('private image requires admin and returns stored bytes without public cache',async()=>{
 const origin='https://mujaprime-biz-id.pages.dev',env={AUTH_SECRET:'test-only-secret-at-least-24-characters',TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'fake'};
 const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];
 const run=(c,host=origin)=>onRequest({request:new Request(host+'/api/recovery-image-admin?id=p1',{headers:{Cookie:c}}),env});
 const original=globalThis.fetch;let calls=0;
 try{globalThis.fetch=async()=>{calls++;return Response.json({results:[{type:'ok',response:{result:{rows:[[{type:'text',value:'data:image/png;base64,iVBORw0KGgo='},{type:'null'}]]}}},{type:'ok'}]});};
 assert.equal((await run('')).status,404);assert.equal(calls,0);
 assert.equal((await run(cookie,'https://other.invalid')).status,404);
 assert.equal((await run('','https://www.mujaprime.biz.id')).status,404);
 assert.equal(calls,0);
 assert.equal((await run(cookie,'https://www.mujaprime.biz.id')).status,200);
 const res=await run(cookie);assert.equal(res.status,200);assert.equal(res.headers.get('Cache-Control'),'private, no-store');assert.equal((await res.arrayBuffer()).byteLength,8);
 }finally{globalThis.fetch=original;}
});

import {onRequest as products} from '../functions/api/recovery-products-admin.js';
test('read-only product detail flags are independent of create permissions',async()=>{
 const env={AUTH_SECRET:'test-only-secret-at-least-24-characters',TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'fake'};
 const request=new Request('https://www.mujaprime.biz.id/api/recovery-products-admin',{headers:{Cookie:adminCookie(await createAdminToken(env,'admin')).split(';')[0]}});
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>Response.json({results:[{response:{result:{rows:[]}}}]});
  for(const [write,create] of [[false,false],[false,true],[true,false]]){
   const r=await products({request,env:{...env,MP_ADMIN_PRODUCT_WRITE_ENABLED:String(write),MP_ADMIN_PRODUCT_CREATE_ENABLED:String(create)}});
   const data=await r.json();assert.equal(data.writeEnabled,write);assert.equal(data.createEnabled,create);
  }
 }finally{globalThis.fetch=original;}
});
