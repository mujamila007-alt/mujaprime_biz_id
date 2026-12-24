import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {recordLegacyFailure,clearLegacyFailures} from '../functions/_legacy-lockout.js';
test('atomic lockout, expiry, version and active guards',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec("CREATE TABLE muja_member_auth(email TEXT,registration_id TEXT,session_version INTEGER,status TEXT,failed_attempts INTEGER,locked_until INTEGER); INSERT INTO muja_member_auth VALUES('test@example.com','id',1,'active',0,NULL)");
 const db={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null})})};
 const fail=(now=1000,version=1)=>recordLegacyFailure(db,'test@example.com','id',version,now);
 for(let i=1;i<=8;i++){const row=await fail();assert.equal(row.failed_attempts,i);assert.equal(row.locked_until,i===8?901000:null);}
 assert.equal(await fail(),null);
 assert.equal(await clearLegacyFailures(db,'test@example.com','id',1,1000),null);
 assert.equal(await fail(901000,2),null);
 assert.equal((await fail(901000)).failed_attempts,1);
 assert.equal((await clearLegacyFailures(db,'test@example.com','id',1,901000)).session_version,1);
 sql.exec("UPDATE muja_member_auth SET status='pending'");
 assert.equal(await fail(901000),null);
 }finally{sql.close();}
});
