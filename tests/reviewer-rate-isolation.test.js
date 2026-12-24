import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {consumeLoginAttempt,consumeGlobalLoginAttempt} from '../functions/_legacy-rate-limit.js';
import {consumeReviewerAttempt,consumeGlobalReviewerAttempt} from '../functions/_reviewer-rate-limit.js';
test('customer exhaustion does not consume reviewer budget',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 for(const p of ['legacy-login-rate.sql','legacy-reviewer-rate.sql'])sql.exec(readFileSync(new URL('../scripts/'+p,import.meta.url),'utf8'));
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null})})};
 const env={AUTH_SECRET:'synthetic-test-secret-not-production'},req=new Request('https://example.com',{headers:{'CF-Connecting-IP':'192.0.2.1'}});
 for(let i=0;i<5;i++){assert.ok(await consumeLoginAttempt(db,env,req,100));assert.ok(await consumeGlobalLoginAttempt(db,100));}
 assert.equal(await consumeLoginAttempt(db,env,req,100),false);
 assert.equal(await consumeGlobalLoginAttempt(db,100),false);
 for(let i=0;i<5;i++){assert.ok(await consumeReviewerAttempt(db,env,req,100));assert.ok(await consumeGlobalReviewerAttempt(db,100));}
 assert.equal(await consumeReviewerAttempt(db,env,req,100),false);
 assert.equal(await consumeGlobalReviewerAttempt(db,100),false);
 }finally{sql.close();}
});
