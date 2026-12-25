import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPairSync,sign} from 'node:crypto';
import {authenticateLegacyGoogle} from '../functions/_legacy-google-login.js';
import {issueGoogleNonce} from '../functions/_legacy-google-nonce.js';
import {legacyGoogleBinding} from '../functions/_legacy-google-binding.js';
import {verifyRecoverySession} from '../functions/_legacy-session.js';
test('Google login requires signature, browser nonce and existing binding',async()=>{
 const sql=new DatabaseSync(':memory:'),original=globalThis.fetch;
 try{
 sql.exec("CREATE TABLE muja_member_auth(email TEXT,registration_id TEXT,password_hash TEXT,session_version INTEGER,status TEXT,locked_until INTEGER,failed_attempts INTEGER); CREATE TABLE muja_login_rate(ip_key TEXT PRIMARY KEY,window_id INTEGER,attempts INTEGER); CREATE TABLE muja_google_nonce(nonce_hash TEXT PRIMARY KEY,browser_hash TEXT,expires_at INTEGER)");
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null,run:async()=>sql.prepare(q).run(...a)})})};
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const env={DB,LEGACY_RECOVERY_ENABLED:'true',LEGACY_PILOT_ENABLED:'true',LEGACY_PILOT_REGISTRATION_ID:'id',AUTH_SECRET:'synthetic-test-secret-not-production',GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com',FIREBASE_PROJECT_ID:'shoppe-muja-prime',FIREBASE_CLIENT_EMAIL:'test@example.com',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'})};
 env.LEGACY_GOOGLE_BINDING_SECRET='synthetic-historical-key-distinct-from-session';
 const row={email:'test@example.com',registration_id:'id',password_hash:'synthetic-hash'};
 sql.prepare("INSERT INTO muja_member_auth VALUES(?,?,?,1,'active',NULL,0)").run(row.email,row.registration_id,row.password_hash);
 sql.exec("CREATE TABLE muja_legacy_google_binding(registration_id TEXT PRIMARY KEY,binding TEXT,imported_at INTEGER)");
 sql.prepare("INSERT INTO muja_legacy_google_binding VALUES(?,?,?)").run(row.registration_id,legacyGoogleBinding(env,row,'subject'),Date.now());
 env.TURSO_DATABASE_URL='libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io';env.TURSO_AUTH_TOKEN='synthetic';
 globalThis.fetch=async(url)=>{
 if(String(url).includes('/oauth2/v3/certs'))return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'test',alg:'RS256',use:'sig'}]});
 if(String(url).startsWith('https://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io/'))return Response.json({results:[{type:'ok',response:{type:'execute',result:{rows:[[{type:'text',value:row.registration_id},{type:'text',value:row.email}]]}}}]});
 throw Error('Unexpected external dependency');
 };
 const browser='A'.repeat(43),b=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const login=async(nonce,secret=browser)=>{
 const now=Math.floor(Date.now()/1000),input=b({alg:'RS256',kid:'test'})+'.'+b({iss:'https://accounts.google.com',aud:env.GOOGLE_CLIENT_ID,sub:'subject',email:row.email,email_verified:true,iat:now,exp:now+3600,nonce});
 const token=input+'.'+sign('RSA-SHA256',Buffer.from(input),privateKey).toString('base64url');
 return authenticateLegacyGoogle(env,new Request('https://example.com/login',{method:'POST',headers:{Origin:'https://example.com','X-Muja-Google':'1','CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-muja_google_nonce='+secret}}),token,nonce);
 };
 const originalSecret=env.LEGACY_GOOGLE_BINDING_SECRET;
 env.LEGACY_GOOGLE_BINDING_SECRET='wrong-historical-key-not-production';
 assert.equal(await login(await issueGoogleNonce(DB,browser)),null);
 env.LEGACY_GOOGLE_BINDING_SECRET=originalSecret;
 const nonce=await issueGoogleNonce(DB,browser);
 assert.equal(await login(nonce,'B'.repeat(43)),null);
 const session=await login(nonce);assert.ok(session);
 assert.deepEqual(await verifyRecoverySession(env,DB,session),{id:'id',scope:'read-only'});
 assert.equal(await login(nonce),null);
 sql.prepare('UPDATE muja_legacy_google_binding SET binding=?').run('0'.repeat(64));assert.equal(await login(await issueGoogleNonce(DB,browser)),null);
 }finally{globalThis.fetch=original;sql.close();}
});
