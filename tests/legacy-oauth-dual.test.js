import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPairSync,sign} from 'node:crypto';
import {inspectPilotGoogleBinding} from '../functions/_legacy-oauth-diagnostic.js';
import {issueReviewerNonce} from '../functions/_reviewer-nonce.js';
import {readFileSync} from 'node:fs';
import {issueGoogleNonce} from '../functions/_legacy-google-nonce.js';
import {legacyGoogleBinding} from '../functions/_legacy-google-binding.js';
import {verifyRecoverySession} from '../functions/_legacy-session.js';
test('dual OAuth diagnostic verifies distinct audiences and consumes both nonces',async()=>{
 const sql=new DatabaseSync(':memory:'),original=globalThis.fetch;
 try{
 sql.exec("CREATE TABLE muja_member_auth(email TEXT,registration_id TEXT,password_hash TEXT,session_version INTEGER,status TEXT,locked_until INTEGER,failed_attempts INTEGER); CREATE TABLE muja_login_rate(ip_key TEXT PRIMARY KEY,window_id INTEGER,attempts INTEGER); CREATE TABLE muja_google_nonce(nonce_hash TEXT PRIMARY KEY,browser_hash TEXT,expires_at INTEGER)");
 for(const p of ['legacy-reviewer-nonce.sql','legacy-reviewer-rate.sql'])sql.exec(readFileSync(new URL('../scripts/'+p,import.meta.url),'utf8'));
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null,run:async()=>sql.prepare(q).run(...a)})})};
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const env={DB,LEGACY_OAUTH_DIAGNOSTIC_ENABLED:'true',OWNERSHIP_RECOVERY_ENABLED:'true',OWNERSHIP_REVIEWER_CLIENT_ID:'456-review.apps.googleusercontent.com',OWNERSHIP_REVIEWER_SUBJECTS:'["reviewer","other"]',LEGACY_RECOVERY_ENABLED:'true',LEGACY_PILOT_ENABLED:'true',LEGACY_PILOT_REGISTRATION_ID:'id',AUTH_SECRET:'synthetic-test-secret-not-production',GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com',FIREBASE_PROJECT_ID:'shoppe-muja-prime',FIREBASE_CLIENT_EMAIL:'test@example.com',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'})};
 const row={email:'test@example.com',registration_id:'id',password_hash:'synthetic-hash'};
 sql.prepare("INSERT INTO muja_member_auth VALUES(?,?,?,1,'active',NULL,0)").run(row.email,row.registration_id,row.password_hash);
 let binding=legacyGoogleBinding(env,row,'subject');
 globalThis.fetch=async(url)=>{
 if(String(url).includes('/oauth2/v3/certs'))return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'test',alg:'RS256',use:'sig'}]});
 if(String(url)==='https://oauth2.googleapis.com/token')return Response.json({access_token:'synthetic'});
 return Response.json({name:'projects/shoppe-muja-prime/databases/(default)/documents/registrations/id',fields:{email:{stringValue:row.email},googleBinding:{stringValue:binding}}});
 };
 const browser='A'.repeat(43),reviewBrowser='B'.repeat(43),b=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const token=(aud,sub,nonce)=>{
 const now=Math.floor(Date.now()/1000),input=b({alg:'RS256',kid:'test'})+'.'+b({iss:'https://accounts.google.com',aud,sub,email:row.email,email_verified:true,iat:now,exp:now+3600,nonce});
 return input+'.'+sign('RSA-SHA256',Buffer.from(input),privateKey).toString('base64url');
 };
 const req=new Request('https://www.mujaprime.biz.id/api/diagnostic',{method:'POST',headers:{Origin:'https://www.mujaprime.biz.id','X-Muja-Diagnostic':'1','CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-muja_google_nonce='+browser+'; __Host-muja_reviewer_nonce='+reviewBrowser}});
 const n=await issueGoogleNonce(DB,browser),r=await issueReviewerNonce(DB,reviewBrowser);
 const customer=token(env.GOOGLE_CLIENT_ID,'subject',n),reviewer=token(env.OWNERSHIP_REVIEWER_CLIENT_ID,'reviewer',r);
 assert.equal(await inspectPilotGoogleBinding(env,req,customer,n,customer,r),false);
 assert.equal(await inspectPilotGoogleBinding(env,req,customer,n,reviewer,r),true);
 assert.equal(await inspectPilotGoogleBinding(env,req,customer,n,reviewer,r),false);
 const r2=await issueReviewerNonce(DB,reviewBrowser);
 assert.equal(await inspectPilotGoogleBinding(env,req,customer,n,token(env.OWNERSHIP_REVIEWER_CLIENT_ID,'reviewer',r2),r2),false);
 sql.exec("DELETE FROM muja_reviewer_rate");
 const n3=await issueGoogleNonce(DB,browser),r3=await issueReviewerNonce(DB,reviewBrowser);
 env.LEGACY_PILOT_REGISTRATION_ID='different-id';
 assert.equal(await inspectPilotGoogleBinding(env,req,token(env.GOOGLE_CLIENT_ID,'subject',n3),n3,token(env.OWNERSHIP_REVIEWER_CLIENT_ID,'reviewer',r3),r3),false);
 assert.equal(sql.prepare('SELECT session_version FROM muja_member_auth').get().session_version,1);
 }finally{globalThis.fetch=original;sql.close();}
});
