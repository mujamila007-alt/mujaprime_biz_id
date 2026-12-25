import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {issueReviewerNonce} from "../functions/_reviewer-nonce.js";
import {persistVerifiedReviewerV2} from "../functions/_reviewer-provenance.js";
test("V2 storage fails closed and atomically consumes nonce",async()=>{
 const db=new DatabaseSync(":memory:");
 try{
 db.exec(readFileSync(new URL("../scripts/legacy-reviewer-nonce.sql",import.meta.url),"utf8"));
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>db.prepare(q).get(...a),run:async()=>db.prepare(q).run(...a)})})};
 const env={DB,OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED:"true",OWNERSHIP_PROVENANCE_KEY_ID:"k1",OWNERSHIP_PROVENANCE_HMAC_KEY:"ab".repeat(32),OWNERSHIP_REVIEWER_CLIENT_ID:"synthetic"};
 const b="A".repeat(43),n=await issueReviewerNonce(DB,b);
 assert.equal(await persistVerifiedReviewerV2(env,"subject",n,b),false);
 db.exec(readFileSync(new URL("../scripts/reviewer-provenance-v2.sql",import.meta.url),"utf8"));
 assert.equal(await persistVerifiedReviewerV2({...env,OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED:"false"},"subject",n,b),false);
 assert.equal(await persistVerifiedReviewerV2(env,"subject",n,"B".repeat(43)),false);
 assert.equal(await persistVerifiedReviewerV2(env,"subject",n,b),true);
 assert.equal(await persistVerifiedReviewerV2(env,"subject",n,b),false);
 assert.equal(db.prepare("SELECT count(*) AS n FROM muja_reviewer_provenance_v2").get().n,1);
 }finally{db.close();}
});
