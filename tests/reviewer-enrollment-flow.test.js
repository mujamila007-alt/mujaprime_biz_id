import {onRequest as route} from "../functions/api/reviewer-enrollment.js";
import {onRequest as middleware} from "../functions/api/_middleware.js";
import test from "node:test";
import {verifyOwnershipReviewer} from "../functions/_ownership-reviewer.js";
import {issueReviewerNonce,consumeReviewerNonce} from "../functions/_reviewer-nonce.js";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {generateKeyPairSync,sign} from "node:crypto";
import {createAdminToken} from "../functions/_admin-auth.js";
import {prepareReviewerEnrollment} from "../functions/_reviewer-enrollment-challenge.js";
import {verifyReviewerEnrollmentProof} from "../functions/_reviewer-enrollment.js";
import {renderReviewerGoogleButton} from "../scripts/reviewer-gis-ui.mjs";
test("admin challenge and signed proof are browser bound and single use",async()=>{
 const sql=new DatabaseSync(":memory:"),original=globalThis.fetch;
 try{
 for(const p of ["legacy-reviewer-nonce.sql","legacy-reviewer-rate.sql","reviewer-provenance-v2.sql"])sql.exec(readFileSync(new URL("../scripts/"+p,import.meta.url),"utf8"));
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null,run:async()=>sql.prepare(q).run(...a)})})};
 const env={DB,OWNERSHIP_PROVENANCE_KEY_ID:"test-key",OWNERSHIP_PROVENANCE_HMAC_KEY:"ab".repeat(32),AUTH_SECRET:"synthetic-test-secret-not-production",OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED:"true",OWNERSHIP_REVIEWER_CLIENT_ID:"456-review.apps.googleusercontent.com",GOOGLE_CLIENT_ID:"123-customer.apps.googleusercontent.com"};
 const admin=await createAdminToken(env,"synthetic-admin");
 const req=cookie=>new Request("https://www.mujaprime.biz.id/api/diagnostic",{method:"POST",headers:{Origin:"https://www.mujaprime.biz.id","X-Muja-Diagnostic":"1","CF-Connecting-IP":"192.0.2.1",Cookie:cookie}});
 assert.equal(await prepareReviewerEnrollment(env,req("")),null);
 const base="muja_admin_session="+admin;
 const send=(cookie,body)=>{const request=new Request("https://www.mujaprime.biz.id/api/reviewer-enrollment",{method:"POST",headers:{Origin:"https://www.mujaprime.biz.id","X-Muja-Diagnostic":"1","CF-Connecting-IP":"192.0.2.1",Cookie:cookie,"Content-Type":"application/json"},body:JSON.stringify(body)});return middleware({request,env,next:()=>route({request,env})});};
 const response=await send(base,{action:"challenge"});assert.equal(response.status,200);const challenge=await response.json();challenge.cookie=response.headers.get("Set-Cookie");assert.ok(challenge.cookie);
 const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});
 globalThis.fetch=async()=>Response.json({keys:[{...publicKey.export({format:"jwk"}),kid:"test",alg:"RS256",use:"sig"}]});
 const b=v=>Buffer.from(JSON.stringify(v)).toString("base64url"),now=Math.floor(Date.now()/1000);
 const input=b({alg:"RS256",kid:"test"})+"."+b({iss:"https://accounts.google.com",aud:challenge.clientId,sub:"synthetic-reviewer",email:"reviewer@example.com",email_verified:true,iat:now,exp:now+3600,nonce:challenge.nonce});
 const token=input+"."+sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url");
 const body={action:"verify",credential:token,nonce:challenge.nonce};
 const missing=await send(base,body);assert.equal(missing.status,403);assert.deepEqual(await missing.json(),{ok:false,reason:"BROWSER_COOKIE"});
 const bound=base+"; "+challenge.cookie.split(";")[0];
 const proof=await send(bound,body);assert.equal(proof.status,200);assert.deepEqual(await proof.json(),{ok:true});
 assert.equal(sql.prepare("SELECT count(*) AS n FROM muja_reviewer_provenance_v2").get().n,1);
 assert.equal(sql.prepare("SELECT count(*) AS n FROM muja_reviewer_nonce").get().n,0);
 const replay=await send(bound,body);assert.equal(replay.status,403);assert.deepEqual(await replay.json(),{ok:false,reason:"PROVENANCE_STORAGE_OR_NONCE"});
 }finally{globalThis.fetch=original;sql.close();}
});
test("GIS adapter submits credential only once",async()=>{
 let callback,calls=0;
 const gis={accounts:{id:{initialize:o=>{callback=o.callback;assert.equal(o.auto_select,false)},renderButton(){}}}};
 renderReviewerGoogleButton(gis,{}, {clientId:"456-review.apps.googleusercontent.com",nonce:"A".repeat(43)},async()=>{calls++});
 await callback({credential:"synthetic"});await callback({credential:"synthetic"});assert.equal(calls,1);
});

test("reviewer authorization rejects unsafe configuration and replay",async()=>{
 const sql=new DatabaseSync(":memory:"),original=globalThis.fetch;
 try{
 sql.exec(readFileSync(new URL("../scripts/legacy-reviewer-nonce.sql",import.meta.url),"utf8"));
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null,run:async()=>sql.prepare(q).run(...a)})})};
 const browser="B".repeat(43),nonce=await issueReviewerNonce(DB,browser);
 const env={OWNERSHIP_RECOVERY_ENABLED:"true",OWNERSHIP_REVIEWER_CLIENT_ID:"456-review.apps.googleusercontent.com",GOOGLE_CLIENT_ID:"123-customer.apps.googleusercontent.com",OWNERSHIP_REVIEWER_SUBJECTS:JSON.stringify(["reviewer-one","reviewer-two"])};
 const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});
 globalThis.fetch=async()=>Response.json({keys:[{...publicKey.export({format:"jwk"}),kid:"stage67-unique",alg:"RS256",use:"sig"}]});
 const b=v=>Buffer.from(JSON.stringify(v)).toString("base64url"),now=Math.floor(Date.now()/1000);
 const token=(sub,aud=env.OWNERSHIP_REVIEWER_CLIENT_ID,n=nonce)=>{const input=b({alg:"RS256",kid:"stage67-unique"})+"."+b({iss:"https://accounts.google.com",aud,sub,email:"reviewer@example.com",email_verified:true,iat:now,exp:now+3600,nonce:n});return input+"."+sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url");};
 const valid=token("reviewer-one");
 for(const patch of [{OWNERSHIP_RECOVERY_ENABLED:"false"},{GOOGLE_CLIENT_ID:env.OWNERSHIP_REVIEWER_CLIENT_ID},{OWNERSHIP_REVIEWER_SUBJECTS:'["reviewer-one"]'},{OWNERSHIP_REVIEWER_SUBJECTS:'["reviewer-one","reviewer-one"]'},{OWNERSHIP_REVIEWER_SUBJECTS:'["reviewer-one"," reviewer-two"]'}])assert.equal(await verifyOwnershipReviewer({...env,...patch},valid,nonce),null);
 assert.equal(await verifyOwnershipReviewer(env,token("unlisted"),nonce),null);
 assert.equal(await verifyOwnershipReviewer(env,token("reviewer-one",env.GOOGLE_CLIENT_ID),nonce),null);
 assert.equal(await verifyOwnershipReviewer(env,token("reviewer-one",env.OWNERSHIP_REVIEWER_CLIENT_ID,"C".repeat(43)),nonce),null);
 assert.equal(await verifyOwnershipReviewer(env,valid,nonce),"reviewer-one");
 assert.equal(await consumeReviewerNonce(DB,nonce,"D".repeat(43)),false);
 const results=await Promise.all([consumeReviewerNonce(DB,nonce,browser),consumeReviewerNonce(DB,nonce,browser)]);
 assert.equal(results.filter(Boolean).length,1);
 assert.equal(await consumeReviewerNonce(DB,nonce,browser),false);
 const expired=await issueReviewerNonce(DB,browser,1000);
 assert.equal(await consumeReviewerNonce(DB,expired,browser,301000),false);
 }finally{globalThis.fetch=original;sql.close();}
});

 test("provenance is internal and generated only after verified proof",()=>{
 const source=readFileSync(new URL("../functions/_reviewer-enrollment.js",import.meta.url),"utf8");
 assert.ok(source.indexOf("if(!await persistVerifiedReviewerV2")>source.indexOf("if(!identity)return null"));
 assert.match(source,/return \{persisted:true\}/);
 const routeSource=readFileSync(new URL("../functions/api/reviewer-enrollment.js",import.meta.url),"utf8");
 assert.match(routeSource,/proof\?\{ok:true\}/);
 });

test("runtime provenance storage is gated, append-only and replay resistant",async()=>{
 const {storeReviewerProvenance}=await import("../functions/_reviewer-provenance.js");
 const sql=new DatabaseSync(":memory:");
 try{
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null})})};
 const env={DB,OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED:"true"};
 const proof={subject:"synthetic-only",provenance:{version:1,source:"google-oidc",subjectDigest:"a".repeat(64),nonceDigest:"b".repeat(64),verifiedAt:Date.now()}};
 assert.equal(await storeReviewerProvenance(env,proof),false);
 sql.exec(readFileSync(new URL("../scripts/reviewer-provenance.sql",import.meta.url),"utf8"));
 assert.equal(await storeReviewerProvenance({...env,OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED:"false"},proof),false);
 assert.equal(await storeReviewerProvenance(env,{provenance:{...proof.provenance,subjectDigest:"raw-subject"}}),false);
 assert.equal(await storeReviewerProvenance(env,proof),true);
 assert.equal(await storeReviewerProvenance(env,proof),false);
 const row=sql.prepare("SELECT * FROM muja_reviewer_provenance").get();
 assert.equal(row.subject_digest,proof.provenance.subjectDigest);
 assert.equal(Object.keys(row).length,5);
 assert.throws(()=>sql.exec("DELETE FROM muja_reviewer_provenance"));
 assert.throws(()=>sql.exec("UPDATE muja_reviewer_provenance SET verified_at=1"));
 }finally{sql.close();}
});
