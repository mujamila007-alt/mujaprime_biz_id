import {pilotAllows} from "./_legacy-pilot.js";
import {verifyRecoverySession} from "./_legacy-session.js";
import {verifyRegistrationOwnership} from "./_legacy-ownership.js";
import {tursoExecute} from "./_turso.js";
// Internal only; no public route. Historical points are not spendable.
export async function readRecoveryDashboard(env,token){
 const deny=stage=>{console.warn(JSON.stringify({event:"legacy_dashboard_denied",stage}));return null;};
 try{
 if(env.LEGACY_RECOVERY_ENABLED!=="true"||!env.DB)return deny("configuration");
 const session=await verifyRecoverySession(env,env.DB,token);if(!session||!pilotAllows(env,session.id))return deny("session");
 const row=await env.DB.prepare("SELECT registration_id,email,status FROM muja_member_auth WHERE registration_id=? AND status='active'").bind(session.id).first();
 if(!await verifyRegistrationOwnership(env,row))return deny("ownership");
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))return deny("database_target");
 const result=await tursoExecute(env,[{sql:"SELECT id,name,points,email FROM users WHERE id=? LIMIT 2",args:[session.id]}]);
 const rows=result[0]?.response?.result?.rows;
 if(!Array.isArray(rows)||rows.length!==1||rows[0][0]?.value!==session.id)return deny("database_identity");
 if(typeof rows[0][3]?.value!=="string"||rows[0][3].value.trim().toLowerCase()!==row.email)return deny("email_mismatch");
 if(!await verifyRecoverySession(env,env.DB,token))return deny("session_recheck");
 return {name:rows[0][1]?.value??null,historicalPoints:rows[0][2]?.value??null,readOnly:true,checkoutEnabled:false,redemptionEnabled:false};
 }catch{return deny("runtime");}
}
