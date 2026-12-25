import {classifyLegacyPassword} from "./_legacy-password.js";
import {recordLegacyFailure} from "./_legacy-lockout.js";
import {pilotAllows} from "./_legacy-pilot.js";
export async function verifyOrRebindGoogle(env,row,identity,password){
 if(env.LEGACY_GOOGLE_REBIND_ENABLED!=="true"||!pilotAllows(env,row.registration_id)||row.status!=="active"||row.locked_until>Date.now()||identity.email_verified!==true||identity.email!==row.email||typeof identity.sub!=="string"||!identity.sub||identity.sub.length>255)return false;
 const existing=await env.DB.prepare("SELECT google_sub FROM muja_google_rebind WHERE registration_id=?").bind(row.registration_id).first();
 if(existing)return existing.google_sub===identity.sub;
 if(typeof password!=="string"||password.length<10||password.length>128)return false;
 const outcome=await classifyLegacyPassword(password,row.password_hash);
 if(outcome==="mismatch")await recordLegacyFailure(env.DB,row.email,row.registration_id,row.session_version);
 if(outcome!=="match")return false;
 const saved=await env.DB.prepare("INSERT INTO muja_google_rebind(registration_id,google_sub,created_at) SELECT registration_id,?,? FROM muja_member_auth WHERE registration_id=? AND email=? AND password_hash=? AND session_version=? AND status='active' AND (locked_until IS NULL OR locked_until<=?) ON CONFLICT DO NOTHING RETURNING google_sub").bind(identity.sub,Date.now(),row.registration_id,row.email,row.password_hash,row.session_version,Date.now()).first();
 return saved?.google_sub===identity.sub;
}
