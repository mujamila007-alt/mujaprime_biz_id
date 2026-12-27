import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {scryptSync,generateKeyPairSync,createHmac} from 'node:crypto';
import {authenticateLegacyPassword} from '../functions/_legacy-login.js';
import {verifyRecoverySession} from '../functions/_legacy-session.js';
import {legacyGoogleBinding,matchesLegacyGoogleBinding} from '../functions/_legacy-google-binding.js';
test('synthetic password login, wrong password, ownership mismatch and global cap',async t=>{
 // Keep all six attempts in the same one-minute rate-limit window.
 const now=Date.now();
 t.mock.method(Date,'now',()=>now);
 const sql=new DatabaseSync(':memory:');
 const original=globalThis.fetch;
 try{
 sql.exec("CREATE TABLE muja_member_auth(email TEXT,registration_id TEXT,password_hash TEXT,session_version INTEGER,status TEXT,locked_until INTEGER,failed_attempts INTEGER); CREATE TABLE muja_login_rate(ip_key TEXT PRIMARY KEY,window_id INTEGER,attempts INTEGER)");
 const salt=Buffer.alloc(16,7),password='synthetic-password';
 const hash=['scrypt','16384','8','1',salt.toString('base64url'),scryptSync(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024}).toString('base64url')].join('$');
 sql.prepare("INSERT INTO muja_member_auth VALUES(?,?,?,1,'active',NULL,0)").run('test@example.com','id',hash);
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null})})};
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const env={TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'synthetic',DB,LEGACY_RECOVERY_ENABLED:'true',LEGACY_PILOT_ENABLED:'true',LEGACY_PILOT_REGISTRATION_ID:'id',AUTH_SECRET:'synthetic-test-secret-not-production',FIREBASE_PROJECT_ID:'shoppe-muja-prime',FIREBASE_CLIENT_EMAIL:'test@example.com',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'})};
 let email='test@example.com';
 globalThis.fetch=async()=>Response.json({results:[{response:{result:{rows:[[{value:'id'},{value:email}]]}}}]});
 const login=(pw,i)=>authenticateLegacyPassword(env,new Request('https://example.com',{headers:{'CF-Connecting-IP':'192.0.2.'+i}}),'test@example.com',pw);
 assert.equal(await login('wrong-password',1),null);
 assert.equal(sql.prepare('SELECT failed_attempts FROM muja_member_auth').get().failed_attempts,1);
 const token=await login(password,2);assert.ok(token);
 assert.deepEqual(await verifyRecoverySession(env,DB,token),{id:'id',scope:'read-only'});
 email='other@example.com';assert.equal(await login(password,3),null);
 email='test@example.com';assert.ok(await login(password,4));assert.ok(await login(password,5));assert.equal(await login(password,6),null);
 sql.exec("DELETE FROM muja_login_rate");
 env.LEGACY_PILOT_REGISTRATION_ID='different';
 assert.equal(await login(password,7),null);
 env.LEGACY_VERIFIED_LOGIN_ENABLED='true';
 assert.ok(await login(password,8));
 email='different@example.test';assert.equal(await login(password,9),null);
 }finally{globalThis.fetch=original;sql.close();}
});
test('legacy HMAC parity and subject/password mismatch',()=>{
 const env={AUTH_SECRET:'synthetic-test-secret-not-production'},row={registration_id:'id',password_hash:'synthetic-hash',email:'test@example.com',status:'active'},identity={sub:'subject',email:row.email,email_verified:true};
 const stored=createHmac('sha256',env.AUTH_SECRET).update(JSON.stringify(['google-member-v1','id','synthetic-hash','subject'])).digest('hex');
 assert.equal(legacyGoogleBinding(env,row,identity.sub),stored);
 assert.equal(matchesLegacyGoogleBinding(env,row,identity,stored),true);
 assert.equal(matchesLegacyGoogleBinding(env,row,{...identity,sub:'other'},stored),false);
 assert.equal(matchesLegacyGoogleBinding(env,{...row,password_hash:'changed'},identity,stored),false);
 assert.equal(matchesLegacyGoogleBinding(env,row,{...identity,email_verified:false},stored),false);
});
