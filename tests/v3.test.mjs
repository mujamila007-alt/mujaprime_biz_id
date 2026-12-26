import test from 'node:test';
import assert from 'node:assert/strict';
import {env,db,transport} from './v3-fixture.mjs';
import {onRequest} from '../functions/api/v3.js';
import {onRequest as middleware} from '../functions/api/_middleware.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
const origin='https://www.mujaprime.biz.id';
async function call(action,data={},cookie='',status=200,source=origin){
 const body=JSON.stringify({action,...data});
 const request=new Request(origin+'/api/v3',{method:'POST',body,headers:{origin:source,cookie,'content-type':'application/json','content-length':String(Buffer.byteLength(body))}});
 const res=await middleware({request,env,next:()=>onRequest({request,env})});
 const result=await res.json();
 assert.equal(res.status,status,action+' '+(result.error||''));
 return {...result,cookie:res.headers.get('set-cookie')?.split(';')[0]};
}
test('V3 isolated lifecycle',async t=>{
 t.mock.method(globalThis,'fetch',transport);
 const creds={email:'test@example.invalid',password:crypto.randomUUID(),name:'Uji',wa:'08111111111'};
 const {recovery}=await call('register',creds);
 await call('register',creds,'',409);
 await call('login',{...creds,password:crypto.randomUUID()},'',401);
 const {cookie}=await call('login',creds);
 await call('profile',{name:'Profil Baru',wa:creds.wa},cookie);
 assert.equal((await call('me',{},cookie)).user.name,'Profil Baru');
 await call('me',{},cookie,403,'https://other.invalid');
 await call('admin.list',{},cookie,403);
 const other={...creds,email:'other@example.invalid'};
 await call('register',other);
 const stranger=(await call('login',other)).cookie;
 const admin=adminCookie(await createAdminToken(env,'owner')).split(';')[0];
 const photo='data:image/jpeg;base64,'+Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(110),Buffer.from([255,217])]).toString('base64');
 for(const method of ['qris','dana','gopay','bsi']){
  await t.test(method,async()=>{
   const buy={key:crypto.randomUUID(),product:'p',method,price:10000};
   if(method==='qris')await call('buy',{...buy,price:1},cookie,409);
   const {id,amount}=await call('buy',buy,cookie);
   assert.equal(amount,method==='qris'?10452:10000);
   assert.equal((await call('buy',buy,cookie)).id,id);
   await call('order',{id},stranger,404);
   await call('proof',{id,photo,method,amount},stranger,409);
   await call('proof',{id,photo,method,amount},cookie);
   await call('proof',{id,photo,method,amount},cookie,409);
   assert.equal((await call('admin.proof',{id},admin)).jpeg,photo);
   const state=method==='bsi'?'rejected':'paid';
   await call('admin.review',{id,state},admin);
   await call('admin.review',{id,state},admin,409);
   assert.equal((await call('order',{id},cookie)).state,state);
  });
 }
 assert.equal((await call('me',{},cookie)).user.points,150);
 assert.equal((await call('admin.list',{},admin)).stats.revenue,30452);
 env.TRANSACTION_HOLD='true';
 await call('buy',{},cookie,503);
 await call('reset',{...creds,code:recovery},'');
 await call('reset',{...creds,code:recovery},'',403);
 await call('me',{},cookie,401);
 await call('logout',{},stranger);
 await call('me',{},stranger,401);
 assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
});
