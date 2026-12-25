import {verifyHistoricalRegistration} from "./_legacy-ownership.js";
import {tursoExecute} from "./_turso.js";
// Identity consistency only; never proof of customer ownership.
export async function reconcileUnboundIdentity(env,id,email){
 try{
 if(env.OWNERSHIP_RECOVERY_ENABLED!=="true"||!env.DB||typeof id!=="string"||!id||id.length>220||typeof email!=="string"||!email||email.length>320||email!==email.trim().toLowerCase())return false;
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))return false;
 if(await env.DB.prepare("SELECT 1 FROM muja_member_auth WHERE registration_id=? OR lower(trim(email))=? LIMIT 1").bind(id,email).first())return false;
 if(!await verifyHistoricalRegistration(env,{registration_id:id,email,status:"active"}))return false;
 const result=await tursoExecute(env,[{sql:"SELECT id,email FROM users WHERE id=? OR lower(trim(email))=? LIMIT 2",args:[id,email]}]);
 const rows=result[0]?.response?.result?.rows;
 return Array.isArray(rows)&&rows.length===1&&rows[0][0]?.value===id&&typeof rows[0][1]?.value==="string"&&rows[0][1].value.trim().toLowerCase()===email;
 }catch{return false;}
}
