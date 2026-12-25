import test from "node:test";
import assert from "node:assert/strict";
import {verifyReviewerEnrollmentProof} from "../functions/_reviewer-enrollment.js";
test("enrollment requires gate, separate audience and admin session",async()=>{
 let calls=0;
 const env={DB:{prepare(){calls++;throw Error("unexpected")}},OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED:"true",OWNERSHIP_REVIEWER_CLIENT_ID:"456-review.apps.googleusercontent.com",GOOGLE_CLIENT_ID:"123-customer.apps.googleusercontent.com"};
 const req=new Request("https://www.mujaprime.biz.id/api/diagnostic",{method:"POST",headers:{Origin:"https://www.mujaprime.biz.id","X-Muja-Diagnostic":"1"}});
 assert.equal(await verifyReviewerEnrollmentProof({},req,"","A".repeat(43)),null);
 assert.equal(await verifyReviewerEnrollmentProof(env,req,"","A".repeat(43)),null);
 assert.equal(await verifyReviewerEnrollmentProof({...env,GOOGLE_CLIENT_ID:env.OWNERSHIP_REVIEWER_CLIENT_ID},req,"","A".repeat(43)),null);
 assert.equal(calls,0);
});
