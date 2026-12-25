import {readAdminToken} from "./_admin-auth.js";
import {verifyGoogleIdentity} from "./_legacy-google-token.js";
import {consumeReviewerNonce,readReviewerBrowserCookie} from "./_reviewer-nonce.js";
import {consumeReviewerAttempt,consumeGlobalReviewerAttempt} from "./_reviewer-rate-limit.js";
// Internal only. Proof is not enrollment or authorization.
export async function verifyReviewerEnrollmentProof(env,request,credential,nonce,diagnostic=null){
 const fail=reason=>{if(diagnostic)diagnostic.reason=reason;return null;};
 try{
 if(env.OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED!=="true"||!env.DB||!env.OWNERSHIP_REVIEWER_CLIENT_ID||env.OWNERSHIP_REVIEWER_CLIENT_ID===env.GOOGLE_CLIENT_ID)return fail("CONFIGURATION");
 const origin="https://www.mujaprime.biz.id";
 if(request.method!=="POST"||new URL(request.url).origin!==origin||request.headers.get("Origin")!==origin||request.headers.get("X-Muja-Diagnostic")!=="1")return fail("REQUEST_ORIGIN");
 if(!await readAdminToken(request,env)||typeof nonce!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(nonce))return fail("ADMIN_OR_NONCE");
 if(!await consumeReviewerAttempt(env.DB,env,request)||!await consumeGlobalReviewerAttempt(env.DB))return fail("RATE_LIMIT_OR_STORAGE");
 const identity=await verifyGoogleIdentity({...env,GOOGLE_CLIENT_ID:env.OWNERSHIP_REVIEWER_CLIENT_ID},credential,Math.floor(Date.now()/1000),nonce,diagnostic);
 if(!identity)return null;
 const browser=readReviewerBrowserCookie(request);
 if(!browser)return fail("BROWSER_COOKIE");
 if(!await consumeReviewerNonce(env.DB,nonce,browser))return fail("NONCE_EXPIRED_OR_MISMATCH");
 // Subject is internal; never log or automatically add to allowlist.
 return {subject:identity.sub};
 }catch{return fail("VERIFICATION_RUNTIME");}
}
