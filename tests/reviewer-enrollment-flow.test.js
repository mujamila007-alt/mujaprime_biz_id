import test from "node:test";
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
 for(const p of ["legacy-reviewer-nonce.sql","legacy-reviewer-rate.sql"])sql.exec(readFileSync(new URL("../scripts/"+p,import.meta.url),"utf8"));
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null,run:async()=>sql.prepare(q).run(...a)})})};
 const env={DB,AUTH_SECRET:"synthetic-test-secret-not-production",OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED:"true",OWNERSHIP_REVIEWER_CLIENT_ID:"456-review.apps.googleusercontent.com",GOOGLE_CLIENT_ID:"123-customer.apps.googleusercontent.com"};
 const admin=await createAdminToken(env,"synthetic-admin");
 const req=cookie=>new Request("https://www.mujaprime.biz.id/api/diagnostic",{method:"POST",headers:{Origin:"https://www.mujaprime.biz.id","X-Muja-Diagnostic":"1","CF-Connecting-IP":"192.0.2.1",Cookie:cookie}});
 assert.equal(await prepareReviewerEnrollment(env,req("")),null);
 const base="muja_admin_session="+admin;
 const challenge=await prepareReviewerEnrollment(env,req(base));assert.ok(challenge);
 const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});
 globalThis.fetch=async()=>Response.json({keys:[{...publicKey.export({format:"jwk"}),kid:"test",alg:"RS256",use:"sig"}]});
 const b=v=>Buffer.from(JSON.stringify(v)).toString("base64url"),now=Math.floor(Date.now()/1000);
 const input=b({alg:"RS256",kid:"test"})+"."+b({iss:"https://accounts.google.com",aud:challenge.clientId,sub:"synthetic-reviewer",email:"reviewer@example.com",email_verified:true,iat:now,exp:now+3600,nonce:challenge.nonce});
 const token=input+"."+sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url");
 assert.equal(await verifyReviewerEnrollmentProof(env,req(base),token,challenge.nonce),null);
 const bound=req(base+"; "+challenge.cookie.split(";")[0]);
 assert.deepEqual(await verifyReviewerEnrollmentProof(env,bound,token,challenge.nonce),{subject:"synthetic-reviewer"});
 assert.equal(await verifyReviewerEnrollmentProof(env,bound,token,challenge.nonce),null);
 }finally{globalThis.fetch=original;sql.close();}
});
test("GIS adapter submits credential only once",async()=>{
 let callback,calls=0;
 const gis={accounts:{id:{initialize:o=>{callback=o.callback;assert.equal(o.auto_select,false)},renderButton(){}}}};
 renderReviewerGoogleButton(gis,{}, {clientId:"456-review.apps.googleusercontent.com",nonce:"A".repeat(43)},async()=>{calls++});
 await callback({credential:"synthetic"});await callback({credential:"synthetic"});assert.equal(calls,1);
});
