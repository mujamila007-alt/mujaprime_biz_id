import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createRecoverySession,verifyRecoverySession} from '../functions/_legacy-session.js';
import {consumeLoginAttempt} from '../functions/_legacy-rate-limit.js';
import {onRequest} from '../functions/api/recovery-scrypt-runtime.js';
import {createAdminToken} from '../functions/_admin-auth.js';
const env={AUTH_SECRET:'synthetic-test-secret-not-production'};
test('admin-only diagnostic',async()=>{
 const url='https://mujaprime-biz-id.pages.dev/api/recovery-scrypt-runtime';
 const headers={Origin:'https://mujaprime-biz-id.pages.dev','X-Muja-Diagnostic':'1'};
 assert.equal((await onRequest({request:new Request(url,{method:'POST',headers}),env})).status,401);
 headers.Cookie='muja_admin_session='+await createAdminToken(env,'test');
 const res=await onRequest({request:new Request(url,{method:'POST',headers}),env});
 assert.equal(res.status,200);const result=await res.json();assert.equal(result.ok,true);assert.equal(result.reason,'MATCH');assert.equal(result.diagnosticVersion,2);
});
test('session expiry, tampering and revocation',async()=>{
 const db={prepare:()=>({bind:()=>({first:async()=>({registration_id:'id',session_version:1})})})};
 const token=await createRecoverySession(env,'id',1,100);
 assert.deepEqual(await verifyRecoverySession(env,db,token,101),{id:'id',scope:'read-only'});
 assert.equal(await verifyRecoverySession(env,db,token,1000),null);
 assert.equal(await verifyRecoverySession(env,db,'x'+token,101),null);
 assert.equal(await verifyRecoverySession(env,{prepare:()=>({bind:()=>({first:async()=>null})})},token,101),null);
});
test('IP rate limit atomic fixed window',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec('CREATE TABLE muja_login_rate(ip_key TEXT PRIMARY KEY,window_id INTEGER,attempts INTEGER)');
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null})})};
 const req=new Request('https://example.com',{headers:{'CF-Connecting-IP':'192.0.2.1'}});
 for(let i=0;i<5;i++)assert.equal(await consumeLoginAttempt(db,env,req,0),true);
 assert.equal(await consumeLoginAttempt(db,env,req,0),false);
 assert.equal(await consumeLoginAttempt(db,env,req,60000),true);
 }finally{sql.close();}
});

import {onRequest as middleware} from '../functions/api/_middleware.js';
test('synthetic diagnostic traverses hold but requires admin; checkout remains blocked',async()=>{
 const origin='https://mujaprime-biz-id.pages.dev',headers={Origin:origin,'X-Muja-Diagnostic':'1'};
 const invoke=async(path,h)=>{const request=new Request(origin+path,{method:'POST',headers:h});return middleware({request,env,next:()=>onRequest({request,env})});};
 assert.equal((await invoke('/api/recovery-scrypt-runtime',headers)).status,401);
 headers.Cookie='muja_admin_session='+await createAdminToken(env,'test');
 assert.equal((await invoke('/api/recovery-scrypt-runtime',headers)).status,200);
 assert.equal((await invoke('/api/checkout',headers)).status,503);
 assert.equal((await invoke('/api/recovery-scrypt-runtime',{})).status,503);
});
