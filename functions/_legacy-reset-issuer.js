import {randomBytes,createHash} from "node:crypto";
import {verifyGoogleIdentity} from "./_legacy-google-token.js";
import {consumeResetNonce} from "./_legacy-reset-nonce.js";
import {verifyRegistrationOwnership} from "./_legacy-ownership.js";
import {pilotAllows} from "./_legacy-pilot.js";
import {consumeLoginAttempt,consumeGlobalLoginAttempt} from "./_legacy-rate-limit.js";
// Internal only: never return a customer grant to an admin.
export async function issuePasswordReset(env,request,credential,nonce){
 if(env.LEGACY_PASSWORD_RESET_ENABLED!=="true"||env.LEGACY_GOOGLE_REBIND_ENABLED!=="true"||!env.DB||request.method!=="POST"||new URL(request.url).origin!=="https://www.mujaprime.biz.id"||request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("X-Muja-Reset")!=="1"||typeof nonce!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(nonce))return null;
 try{
 if(!await consumeLoginAttempt(env.DB,env,request,Date.now(),"reset")||!await consumeGlobalLoginAttempt(env.DB,Date.now(),"reset"))return null;
 const identity=await verifyGoogleIdentity(env,credential,Math.floor(Date.now()/1000),nonce);
 if(!identity||!await consumeResetNonce(env.DB,nonce,request))return null;
 const row=await env.DB.prepare("SELECT a.registration_id,a.email,a.status,a.session_version,g.created_at FROM muja_member_auth a JOIN muja_google_rebind g ON g.registration_id=a.registration_id WHERE a.email=? AND g.google_sub=? AND a.status='active'").bind(identity.email,identity.sub).first();
 if(!row||!pilotAllows(env,row.registration_id)||!await verifyRegistrationOwnership(env,row))return null;
 const token=randomBytes(32).toString("base64url"),digest=createHash("sha256").update("muja-password-reset-v1:"+token).digest("hex");
 const saved=await env.DB.prepare("INSERT INTO muja_password_reset_grant_v2(digest,registration_id,email,google_sub,binding_created_at,session_version,expires_at) SELECT ?,a.registration_id,a.email,g.google_sub,g.created_at,a.session_version,? FROM muja_member_auth a JOIN muja_google_rebind g ON g.registration_id=a.registration_id WHERE a.registration_id=? AND a.email=? AND a.session_version=? AND a.status='active' AND g.google_sub=? AND g.created_at=? RETURNING digest").bind(digest,Date.now()+300000,row.registration_id,identity.email,row.session_version,identity.sub,row.created_at).first();
 return saved?.digest===digest?{id:row.registration_id,token}:null;
 }catch{return null;}
}
