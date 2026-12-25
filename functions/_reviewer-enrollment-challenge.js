import {Buffer} from "node:buffer";
import {readAdminToken} from "./_admin-auth.js";
import {issueReviewerNonce} from "./_reviewer-nonce.js";
import {consumeReviewerAttempt,consumeGlobalReviewerAttempt} from "./_reviewer-rate-limit.js";
// Internal only; no route. Requires explicit enrollment gate.
export async function prepareReviewerEnrollment(env,request){
 try{
 const origin="https://www.mujaprime.biz.id",id=env.OWNERSHIP_REVIEWER_CLIENT_ID;
 if(env.OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED!=="true"||!env.DB||typeof id!=="string"||!/^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(id)||id===env.GOOGLE_CLIENT_ID)return null;
 if(request.method!=="POST"||new URL(request.url).origin!==origin||request.headers.get("Origin")!==origin||request.headers.get("X-Muja-Diagnostic")!=="1"||!await readAdminToken(request,env))return null;
 if(!await consumeReviewerAttempt(env.DB,env,request)||!await consumeGlobalReviewerAttempt(env.DB))return null;
 const browser=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
 const nonce=await issueReviewerNonce(env.DB,browser);
 return {clientId:id,nonce,cookie:"__Host-muja_reviewer_nonce="+browser+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=300"};
 }catch{return null;}
}
