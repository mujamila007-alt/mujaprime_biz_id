import {readAdminToken} from "./_admin-auth.js";
import {verifyGoogleIdentity} from "./_legacy-google-token.js";
import {consumeReviewerNonce,readReviewerBrowserCookie} from "./_reviewer-nonce.js";
import {consumeReviewerAttempt,consumeGlobalReviewerAttempt} from "./_reviewer-rate-limit.js";
// Internal only. Proof is not enrollment or authorization.
export async function verifyReviewerEnrollmentProof(env,request,credential,nonce){
 try{
 if(env.OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED!=="true"||!env.DB||!env.OWNERSHIP_REVIEWER_CLIENT_ID||env.OWNERSHIP_REVIEWER_CLIENT_ID===env.GOOGLE_CLIENT_ID)return null;
 const origin="https://www.mujaprime.biz.id";
 if(request.method!=="POST"||new URL(request.url).origin!==origin||request.headers.get("Origin")!==origin||request.headers.get("X-Muja-Diagnostic")!=="1")return null;
 if(!await readAdminToken(request,env)||typeof nonce!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(nonce))return null;
 if(!await consumeReviewerAttempt(env.DB,env,request)||!await consumeGlobalReviewerAttempt(env.DB))return null;
 const identity=await verifyGoogleIdentity({...env,GOOGLE_CLIENT_ID:env.OWNERSHIP_REVIEWER_CLIENT_ID},credential,Math.floor(Date.now()/1000),nonce);
 if(!identity||!await consumeReviewerNonce(env.DB,nonce,readReviewerBrowserCookie(request)))return null;
 // Subject is internal; never log or automatically add to allowlist.
 return {subject:identity.sub};
 }catch{return null;}
}
