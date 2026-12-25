import {reconcileUnboundIdentity} from "./_ownership-reconcile.js";
import {consumeReviewerAttempt,consumeGlobalReviewerAttempt} from "./_reviewer-rate-limit.js";
import {Buffer} from "node:buffer";
import {verifyOwnershipReviewer} from "./_ownership-reviewer.js";
import {issueReviewerNonce,consumeReviewerNonce,readReviewerBrowserCookie} from "./_reviewer-nonce.js";
const random=()=>Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
const hash=async s=>Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))).toString("hex");
const valid=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{43}$/.test(s);
const ref=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{16,128}$/.test(s);
// Domain-separated browser binding prevents enrollment or another request nonce from approving this request.
export const ownershipReviewerBinding=async(browser,id)=>valid(browser)&&valid(id)?Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(["ownership-approval-v1",browser,id])))).toString("base64url"):null;
const enabled=e=>e.OWNERSHIP_RECOVERY_ENABLED==="true"&&!!e.DB;
// No public routes. Trusted provider adapters deliberately not implemented.
// Until those adapters exist, submission and grant issuance always fail closed.
export async function submitOwnershipRequest(env,request,id,email){
 if(!enabled(env)||!request||request.method!=="POST"||request.headers.get("Origin")!==new URL(request.url).origin)return null;
 if(!await reconcileUnboundIdentity(env,id,email))return null;
 // Trusted contact and consent adapters not provisioned: never insert a request yet.
 return null;
}
export async function issueOwnershipGrant(env,request,id){return null;}
export async function approveOwnershipRequest(env,request,id,now=Date.now(),credential,nonce){
 try{
 if(!enabled(env)||!valid(id)||request.method!=="POST"||request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("X-Muja-Recovery")!=="1")return false;
 if(!await consumeReviewerAttempt(env.DB,env,request)||!await consumeGlobalReviewerAttempt(env.DB))return false;
 const subject=await verifyOwnershipReviewer(env,credential,nonce);
 if(!subject||!await consumeReviewerNonce(env.DB,nonce,await ownershipReviewerBinding(readReviewerBrowserCookie(request),id),now))return false;
 const row=await env.DB.prepare("UPDATE muja_ownership_requests SET reviewer_one=COALESCE(reviewer_one,?), reviewer_two=CASE WHEN reviewer_one IS NOT NULL THEN ? ELSE NULL END WHERE id=? AND expires_at>? AND consumed_at IS NULL AND reviewer_two IS NULL AND (reviewer_one IS NULL OR reviewer_one<>?) AND NOT EXISTS (SELECT 1 FROM muja_member_auth WHERE registration_id=muja_ownership_requests.registration_id) RETURNING id").bind(subject,subject,id,now,subject).first();
 return !!row;
 }catch{return false;}
}
// Internal primitive; no credential creation. Caller must supply independently verified identity.
export async function consumeOwnershipGrant(env,id,grant,browser,identity,now=Date.now()){
 try{
 if(!enabled(env)||![id,grant,browser,identity].every(valid))return null;
 const allowed=JSON.parse(env.OWNERSHIP_REVIEWER_SUBJECTS||"[]");
 if(!env.OWNERSHIP_REVIEWER_CLIENT_ID||env.OWNERSHIP_REVIEWER_CLIENT_ID===env.GOOGLE_CLIENT_ID||!Array.isArray(allowed)||allowed.length<2||new Set(allowed).size!==allowed.length||!allowed.every(s=>typeof s==="string"&&s.length>0&&s.length<=255&&!/[\s\x00-\x1f\x7f]/.test(s)))return null;
 const row=await env.DB.prepare("UPDATE muja_ownership_requests SET consumed_at=? WHERE id=? AND grant_hash=? AND browser_hash=? AND identity_hash=? AND expires_at>? AND grant_expires>? AND consumed_at IS NULL AND reviewer_one IS NOT NULL AND reviewer_two IS NOT NULL AND reviewer_one<>reviewer_two AND reviewer_one IN (SELECT value FROM json_each(?)) AND reviewer_two IN (SELECT value FROM json_each(?)) AND NOT EXISTS (SELECT 1 FROM muja_member_auth WHERE registration_id=muja_ownership_requests.registration_id) RETURNING registration_id").bind(now,id,await hash(grant),await hash(browser),await hash(identity),now,now,JSON.stringify(allowed),JSON.stringify(allowed)).first();
 return row?.registration_id||null;
 }catch{return null;}
}

export async function cleanupExpiredOwnershipRequests(env,now=Date.now()){
 if(!enabled(env)||!Number.isSafeInteger(now)||now<0)return null;
 // Preserve reviewed requests and consumed grants for audit.
 return env.DB.prepare("DELETE FROM muja_ownership_requests WHERE id IN (SELECT id FROM muja_ownership_requests WHERE expires_at<=? AND reviewer_one IS NULL AND consumed_at IS NULL ORDER BY expires_at LIMIT 500)").bind(now).run();
}

export async function prepareOwnershipReviewerChallenge(env,request,id){
 try{
 if(!enabled(env)||!valid(id)||!env.OWNERSHIP_REVIEWER_CLIENT_ID||request.method!=="POST"||request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("X-Muja-Recovery")!=="1")return null;
 if(!await consumeReviewerAttempt(env.DB,env,request)||!await consumeGlobalReviewerAttempt(env.DB))return null;
 const browser=random(),nonce=await issueReviewerNonce(env.DB,await ownershipReviewerBinding(browser,id));
 return {nonce,cookie:"__Host-muja_reviewer_nonce="+browser+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=300"};
 }catch{return null;}
}
