import {verifyOrRebindGoogle} from "./_legacy-google-rebind.js";
import {recordGoogleStage} from "./_legacy-google-runtime.js";
import {pilotAllows} from "./_legacy-pilot.js";
import {consumeGoogleNonce,readGoogleBrowserCookie} from "./_legacy-google-nonce.js";
import {verifyGoogleIdentity} from "./_legacy-google-token.js";
import {verifyRegistrationOwnership} from "./_legacy-ownership.js";
import {readMigratedGoogleBinding} from "./_legacy-google-binding-store.js";
import {matchesLegacyGoogleBinding,historicalGoogleSecret} from "./_legacy-google-binding.js";
import {consumeLoginAttempt,consumeGlobalLoginAttempt} from "./_legacy-rate-limit.js";
import {clearLegacyFailures} from "./_legacy-lockout.js";
import {createRecoverySession} from "./_legacy-session.js";
export async function authenticateLegacyGoogle(env,request,credential,nonce,password){
 const deny=async stage=>{console.warn(JSON.stringify({event:"legacy_google_denied",stage}));await recordGoogleStage(env.DB,stage);return null;};
 try{
 if(env.LEGACY_RECOVERY_ENABLED!=="true"||!env.DB||request.method!=="POST"||request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("X-Muja-Google")!=="1")return deny("configuration_or_origin");
 if(!await consumeLoginAttempt(env.DB,env,request)||!await consumeGlobalLoginAttempt(env.DB))return deny("rate_limit");
 if(typeof nonce!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(nonce))return deny("nonce_format");
 const diagnostic={};const identity=await verifyGoogleIdentity(env,credential,Math.floor(Date.now()/1000),nonce,diagnostic);if(!identity)return deny(diagnostic.reason||"google_token");
 if(!await consumeGoogleNonce(env.DB,nonce,readGoogleBrowserCookie(request)))return deny("browser_nonce");
 const row=await env.DB.prepare("SELECT email,registration_id,password_hash,session_version,status,locked_until FROM muja_member_auth WHERE email=? AND status='active'").bind(identity.email).first();
 if(!row||!pilotAllows(env,row.registration_id)||row.locked_until>Date.now())return deny("account_or_pilot");
 if(!await verifyRegistrationOwnership(env,row))return deny("turso_ownership");
 const binding=await readMigratedGoogleBinding(env,row);
 if(env.LEGACY_GOOGLE_REBIND_ENABLED==="true"){
 if(!await verifyOrRebindGoogle(env,row,identity,password))return deny("google_rebind_denied");
 }else if(!binding||!historicalGoogleSecret(env)||!matchesLegacyGoogleBinding(env,row,identity,binding))return deny("historical_binding_mismatch");
 if(!await clearLegacyFailures(env.DB,row.email,row.registration_id,row.session_version))return deny("session_version");
 const session=await createRecoverySession(env,row.registration_id,row.session_version);
 if(!session)return deny("session_creation");await recordGoogleStage(env.DB,"session_created");return session;
 }catch{return deny("runtime");}
}
