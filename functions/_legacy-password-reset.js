import {randomBytes,scrypt,createHash} from "node:crypto";
import {verifyRegistrationOwnership} from "./_legacy-ownership.js";
import {pilotAllows} from "./_legacy-pilot.js";
// Internal consumer only. No public endpoint or grant issuer.
export async function consumePasswordReset(env,id,token,password){
 if(env.LEGACY_PASSWORD_RESET_ENABLED!=="true"||!env.DB||!pilotAllows(env,id)||typeof token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token)||typeof password!=="string"||password.length<12||password.length>128)return false;
 try{
 const digest=createHash("sha256").update("muja-password-reset-v1:"+token).digest("hex");
 const row=await env.DB.prepare("SELECT registration_id,email,status,session_version FROM muja_member_auth WHERE registration_id=? AND status='active'").bind(id).first();
 if(!row||!await verifyRegistrationOwnership(env,row))return false;
 const salt=randomBytes(16);
 const key=await new Promise((resolve,reject)=>scrypt(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024},(e,k)=>e?reject(e):resolve(k)));
 const hash="scrypt$16384$8$1$"+salt.toString("base64url")+"$"+key.toString("base64url");
 const now=Date.now();
 // Atomic batch: update only with valid grant, then consume only if update changed one row.
 const results=await env.DB.batch([
 env.DB.prepare("UPDATE muja_member_auth SET password_hash=?,session_version=session_version+1,failed_attempts=0,locked_until=NULL WHERE registration_id=? AND email=? AND status='active' AND session_version=? AND EXISTS (SELECT 1 FROM muja_password_reset_grant WHERE digest=? AND registration_id=? AND session_version=? AND consumed_at IS NULL AND expires_at>?)").bind(hash,id,row.email,row.session_version,digest,id,row.session_version,now),
 env.DB.prepare("UPDATE muja_password_reset_grant SET consumed_at=? WHERE digest=? AND registration_id=? AND session_version=? AND consumed_at IS NULL AND changes()=1").bind(now,digest,id,row.session_version)
 ]);
 return results[0]?.meta?.changes===1&&results[1]?.meta?.changes===1;
 }catch{return false;}
}
