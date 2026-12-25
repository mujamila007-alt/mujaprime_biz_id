import {consumeGoogleNonce,readGoogleBrowserCookie} from "./_legacy-google-nonce.js";
import {verifyGoogleIdentity} from "./_legacy-google-token.js";
import {readLegacyGoogleBinding} from "./_legacy-ownership.js";
import {matchesLegacyGoogleBinding} from "./_legacy-google-binding.js";
import {pilotAllows} from "./_legacy-pilot.js";
import {verifyOwnershipReviewer} from "./_ownership-reviewer.js";
import {consumeReviewerNonce,readReviewerBrowserCookie} from "./_reviewer-nonce.js";
import {consumeReviewerAttempt,consumeGlobalReviewerAttempt} from "./_reviewer-rate-limit.js";
// Internal only; no public route or session issuance.
export async function inspectPilotGoogleBinding(env,request,credential,nonce,reviewerCredential,reviewerNonce){
 try{
 if(env.LEGACY_OAUTH_DIAGNOSTIC_ENABLED!=="true"||!env.DB||typeof nonce!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(nonce))return false;
 if(!request||request.method!=="POST"||new URL(request.url).origin!=="https://www.mujaprime.biz.id"||request.headers.get("Origin")!=="https://www.mujaprime.biz.id"||request.headers.get("X-Muja-Diagnostic")!=="1")return false;
 if(!env.OWNERSHIP_REVIEWER_CLIENT_ID||env.OWNERSHIP_REVIEWER_CLIENT_ID===env.GOOGLE_CLIENT_ID)return false;
 if(!await consumeReviewerAttempt(env.DB,env,request)||!await consumeGlobalReviewerAttempt(env.DB))return false;
 if(!await verifyOwnershipReviewer(env,reviewerCredential,reviewerNonce)||!await consumeReviewerNonce(env.DB,reviewerNonce,readReviewerBrowserCookie(request)))return false;
 const identity=await verifyGoogleIdentity(env,credential,Math.floor(Date.now()/1000),nonce);
 if(!identity||!await consumeGoogleNonce(env.DB,nonce,readGoogleBrowserCookie(request)))return false;
 const row=await env.DB.prepare("SELECT email,registration_id,password_hash,status FROM muja_member_auth WHERE email=? AND status='active'").bind(identity.email).first();
 if(!row||!pilotAllows(env,row.registration_id))return false;
 return matchesLegacyGoogleBinding(env,row,identity,await readLegacyGoogleBinding(env,row));
 }catch{return false;}
}
