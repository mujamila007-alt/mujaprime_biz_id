import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {scryptSync,randomBytes} from 'node:crypto';
import {verifyOrRebindGoogle} from '../functions/_legacy-google-rebind.js';
test('pilot rebind requires password and cannot replace subject',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec("CREATE TABLE muja_member_auth(email TEXT,registration_id TEXT,password_hash TEXT,session_version INTEGER,status TEXT,locked_until INTEGER,failed_attempts INTEGER); CREATE TABLE muja_google_rebind(registration_id TEXT PRIMARY KEY,google_sub TEXT UNIQUE,created_at INTEGER)");
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null})})};
 const password='synthetic-password',salt=randomBytes(16);
 const hash='scrypt$16384$8$1$'+salt.toString('base64url')+'$'+scryptSync(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024}).toString('base64url');
 const row={email:'test@example.com',registration_id:'pilot',password_hash:hash,session_version:1,status:'active',locked_until:null};
 sql.prepare("INSERT INTO muja_member_auth VALUES(?,?,?,1,'active',NULL,0)").run(row.email,row.registration_id,hash);
 const env={DB,LEGACY_RECOVERY_ENABLED:'true',LEGACY_PILOT_ENABLED:'true',LEGACY_PILOT_REGISTRATION_ID:'pilot'};
 const identity={email:row.email,email_verified:true,sub:'subject'};
 assert.equal(await verifyOrRebindGoogle(env,row,identity,password),false);
 env.LEGACY_GOOGLE_REBIND_ENABLED='true';
 assert.equal(await verifyOrRebindGoogle(env,row,identity,'wrong-password'),false);
 assert.equal(await verifyOrRebindGoogle(env,row,{...identity,email_verified:false},password),false);
 assert.equal(await verifyOrRebindGoogle(env,row,identity,password),true);
 assert.equal(await verifyOrRebindGoogle(env,row,identity),true);
 assert.equal(await verifyOrRebindGoogle(env,row,{...identity,sub:'other'},password),false);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM muja_google_rebind').get().n,1);
 }finally{sql.close();}
});
