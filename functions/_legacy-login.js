import {memberLoginAllowed} from "./_legacy-pilot.js";
import {classifyLegacyPassword} from "./_legacy-password.js";
import {recordLegacyFailure,clearLegacyFailures} from "./_legacy-lockout.js";
import {consumeLoginAttempt,consumeGlobalLoginAttempt} from "./_legacy-rate-limit.js";
import {verifyRegistrationOwnership} from "./_legacy-ownership.js";
import {createRecoverySession} from "./_legacy-session.js";
// Internal only. No endpoint. Disabled unless explicitly enabled after review.
export async function authenticateLegacyPassword(env,request,email,password){
 const deny=stage=>{console.warn(JSON.stringify({event:"legacy_login_denied",stage}));return null;};
 let stage="configuration";
 try{
 if(env.LEGACY_RECOVERY_ENABLED!=="true"||!env.DB)return deny(stage);
 stage="input";
 if(typeof email!=="string"||email.length>320||typeof password!=="string"||password.length<10||password.length>128)return deny(stage);
 stage="ip_rate";
 if(!await consumeLoginAttempt(env.DB,env,request))return deny(stage);
 stage="global_rate";
 if(!await consumeGlobalLoginAttempt(env.DB))return deny(stage);
 stage="account_lookup";
 email=email.trim().toLowerCase();
 const row=await env.DB.prepare("SELECT email,registration_id,password_hash,session_version,status,locked_until FROM muja_member_auth WHERE email=? AND status='active'").bind(email).first();
 if(!row)return deny(stage);
 stage="pilot";
 if(!memberLoginAllowed(env,row.registration_id))return deny(stage);
 stage="lockout";
 if(row.locked_until>Date.now())return deny(stage);
 stage="password_runtime";
 const outcome=await classifyLegacyPassword(password,row.password_hash);
 if(outcome==="unavailable")return deny(stage);
 if(outcome==="mismatch"){
 stage="password_mismatch";
 await recordLegacyFailure(env.DB,email,row.registration_id,row.session_version);return deny(stage);
 }
 stage="ownership";
 if(!await verifyRegistrationOwnership(env,row,memberLoginAllowed))return deny(stage);
 stage="clear_failures";
 if(!await clearLegacyFailures(env.DB,email,row.registration_id,row.session_version))return deny(stage);
 stage="session";
 const token=await createRecoverySession(env,row.registration_id,row.session_version);
 return token||deny(stage);
 }catch{return deny(stage);}
}
