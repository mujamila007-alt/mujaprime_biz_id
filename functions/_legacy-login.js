import {pilotAllows} from "./_legacy-pilot.js";
import {classifyLegacyPassword} from "./_legacy-password.js";
import {recordLegacyFailure,clearLegacyFailures} from "./_legacy-lockout.js";
import {consumeLoginAttempt,consumeGlobalLoginAttempt} from "./_legacy-rate-limit.js";
import {verifyRegistrationOwnership} from "./_legacy-ownership.js";
import {createRecoverySession} from "./_legacy-session.js";
// Internal only. No endpoint. Disabled unless explicitly enabled after review.
export async function authenticateLegacyPassword(env,request,email,password){
 try{
 if(env.LEGACY_RECOVERY_ENABLED!=="true"||!env.DB)return null;
 if(typeof email!=="string"||email.length>320||typeof password!=="string"||password.length<10||password.length>128)return null;
 if(!await consumeLoginAttempt(env.DB,env,request)||!await consumeGlobalLoginAttempt(env.DB))return null;
 email=email.trim().toLowerCase();
 const row=await env.DB.prepare("SELECT email,registration_id,password_hash,session_version,status,locked_until FROM muja_member_auth WHERE email=? AND status='active'").bind(email).first();
 if(!row||!pilotAllows(env,row.registration_id)||row.locked_until>Date.now())return null;
 const outcome=await classifyLegacyPassword(password,row.password_hash);
 if(outcome==="unavailable")return null;
 if(outcome==="mismatch"){
 await recordLegacyFailure(env.DB,email,row.registration_id,row.session_version);return null;
 }
 if(!await verifyRegistrationOwnership(env,row))return null;
 if(!await clearLegacyFailures(env.DB,email,row.registration_id,row.session_version))return null;
 return await createRecoverySession(env,row.registration_id,row.session_version);
 }catch{return null;}
}
