import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {generateKeyPairSync,sign} from "node:crypto";
import {onRequest} from "../functions/api/recovery-reset.js";
import {onRequest as gate} from "../functions/api/_middleware.js";
import {verifyLegacyPassword} from "../functions/_legacy-password.js";
import {createRecoverySession,verifyRecoverySession} from "../functions/_legacy-session.js";

const ORIGIN="https://www.mujaprime.biz.id",URL_=ORIGIN+"/api/recovery-reset",AUD="123-test.apps.googleusercontent.com";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"k1",alg:"RS256",use:"sig"};
const b=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const idToken=(nonce,sub)=>{const now=Math.floor(Date.now()/1000),data=b({alg:"RS256",kid:"k1"})+"."+b({iss:"https://accounts.google.com",aud:AUD,sub,email:"pilot@example.com",email_verified:true,nonce,iat:now,exp:now+600});return data+"."+sign("sha256",Buffer.from(data),privateKey).toString("base64url");};

test("reset endpoint: disabled by default, then full flow once",async()=>{
 const db=new DatabaseSync(":memory:"),original=globalThis.fetch;
 db.exec("CREATE TABLE muja_member_auth(registration_id TEXT PRIMARY KEY,email TEXT,status TEXT,session_version INTEGER,password_hash TEXT,failed_attempts INTEGER,locked_until INTEGER);CREATE TABLE muja_google_rebind(registration_id TEXT PRIMARY KEY,google_sub TEXT UNIQUE,created_at INTEGER);CREATE TABLE muja_login_rate(ip_key TEXT PRIMARY KEY,window_id INTEGER,attempts INTEGER);INSERT INTO muja_member_auth VALUES('pilot','pilot@example.com','active',1,'old',0,NULL);INSERT INTO muja_google_rebind VALUES('pilot','subject',1)");
 db.exec(readFileSync(new URL("../scripts/legacy-password-reset.sql",import.meta.url),"utf8"));
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>db.prepare(q).get(...a)||null,run:async()=>db.prepare(q).run(...a)})})};
 const env={DB,GOOGLE_CLIENT_ID:AUD,AUTH_SECRET:"s".repeat(32),LEGACY_RECOVERY_ENABLED:"true",LEGACY_PILOT_ENABLED:"true",LEGACY_GOOGLE_REBIND_ENABLED:"true",LEGACY_PILOT_REGISTRATION_ID:"pilot",TURSO_DATABASE_URL:"libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io",TURSO_AUTH_TOKEN:"synthetic"};
 globalThis.fetch=async url=>String(url).includes("googleapis.com/oauth2")?Response.json({keys:[jwk]}):Response.json({results:[{response:{result:{rows:[[{value:"pilot"},{value:"pilot@example.com"}]]}}}]});
 const post=(body,cookie)=>new Request(URL_,{method:"POST",headers:{"Content-Type":"application/json",Origin:ORIGIN,"X-Muja-Reset":"1","CF-Connecting-IP":"192.0.2.1",...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});
 const call=async(body,cookie)=>onRequest({env,request:post(body,cookie)});
 try{
  assert.equal((await call({action:"challenge"})).status,503);
  assert.equal((await (await onRequest({env,request:new Request(URL_)})).json()).enabled,false);
  assert.equal((await gate({env,request:post({}),next:()=>assert.fail("must stay held")})).status,503);
  env.LEGACY_PASSWORD_RESET_ENABLED="true";
  assert.equal((await gate({env,request:post({}),next:()=>new Response("next")})).status,200);
  for(const h of ["Origin","X-Muja-Reset","Content-Type"]){
   const request=post({action:"challenge"});request.headers.delete(h);
   assert.equal((await onRequest({env,request})).status,403);
  }
  const session=await createRecoverySession(env,"pilot",1);
  const start=async()=>{db.exec("DELETE FROM muja_login_rate");const r=await call({action:"challenge"});assert.equal(r.status,200);return {nonce:(await r.json()).nonce,cookie:r.headers.get("Set-Cookie").split(";")[0]};};
  let c=await start();
  assert.equal((await call({action:"reset",nonce:c.nonce,credential:idToken(c.nonce,"subject"),password:"short"},c.cookie)).status,400);
  assert.equal((await call({action:"reset",nonce:c.nonce,credential:idToken(c.nonce,"intruder"),password:"synthetic-new-password"},c.cookie)).status,401);
  assert.equal(db.prepare("SELECT session_version v FROM muja_member_auth").get().v,1);
  c=await start();
  const body={action:"reset",nonce:c.nonce,credential:idToken(c.nonce,"subject"),password:"synthetic-new-password"};
  assert.equal((await call(body,c.cookie)).status,200);
  assert.equal((await call(body,c.cookie)).status,401);
  const row=db.prepare("SELECT * FROM muja_member_auth").get();
  assert.equal(row.session_version,2);
  assert.equal(await verifyLegacyPassword("synthetic-new-password",row.password_hash),true);
  assert.equal(await verifyRecoverySession(env,DB,session),null);
 }finally{globalThis.fetch=original;db.close();}
});
