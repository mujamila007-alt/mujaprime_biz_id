import {pilotAllows} from "./_legacy-pilot.js";
import {consumeGoogleNonce,readGoogleBrowserCookie} from "./_legacy-google-nonce.js";
import {verifyGoogleIdentity} from "./_legacy-google-token.js";
import {readLegacyGoogleBinding} from "./_legacy-ownership.js";
import {matchesLegacyGoogleBinding} from "./_legacy-google-binding.js";
import {consumeLoginAttempt,consumeGlobalLoginAttempt} from "./_legacy-rate-limit.js";
import {clearLegacyFailures} from "./_legacy-lockout.js";
import {createRecoverySession} from "./_legacy-session.js";
export async function authenticateLegacyGoogle(env,request,credential,nonce){
 try{
 if(env.LEGACY_RECOVERY_ENABLED!=="true"||!env.DB||request.method!=="POST"||request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("X-Muja-Google")!=="1")return null;
 if(!await consumeLoginAttempt(env.DB,env,request)||!await consumeGlobalLoginAttempt(env.DB))return null;
 if(typeof nonce!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(nonce))return null;
 const identity=await verifyGoogleIdentity(env,credential,Math.floor(Date.now()/1000),nonce);if(!identity)return null;
 if(!await consumeGoogleNonce(env.DB,nonce,readGoogleBrowserCookie(request)))return null;
 const row=await env.DB.prepare("SELECT email,registration_id,password_hash,session_version,status,locked_until FROM muja_member_auth WHERE email=? AND status='active'").bind(identity.email).first();
 if(!row||!pilotAllows(env,row.registration_id)||row.locked_until>Date.now())return null;
 const binding=await readLegacyGoogleBinding(env,row);
 if(!matchesLegacyGoogleBinding(env,row,identity,binding))return null;
 if(!await clearLegacyFailures(env.DB,row.email,row.registration_id,row.session_version))return null;
 return await createRecoverySession(env,row.registration_id,row.session_version);
 }catch{return null;}
}
