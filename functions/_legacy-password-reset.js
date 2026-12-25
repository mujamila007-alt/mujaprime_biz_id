import {randomBytes,scrypt,createHash} from "node:crypto";
import {verifyRegistrationOwnership} from "./_legacy-ownership.js";
import {pilotAllows} from "./_legacy-pilot.js";
// Internal consumer only. The customer endpoint keeps the grant server-side.
export async function consumePasswordReset(env,id,token,password){
 if(env.LEGACY_PASSWORD_RESET_ENABLED!=="true"||env.LEGACY_GOOGLE_REBIND_ENABLED!=="true"||!env.DB||!pilotAllows(env,id)||typeof token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token)||typeof password!=="string"||password.length<12||password.length>128)return false;
 try{
 const digest=createHash("sha256").update("muja-password-reset-v1:"+token).digest("hex");
 const row=await env.DB.prepare("SELECT registration_id,email,status,session_version FROM muja_member_auth WHERE registration_id=? AND status='active'").bind(id).first();
 if(!row||!await verifyRegistrationOwnership(env,row))return false;
 const salt=randomBytes(16);
 const key=await new Promise((resolve,reject)=>scrypt(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024},(e,k)=>e?reject(e):resolve(k)));
 const hash="scrypt$16384$8$1$"+salt.toString("base64url")+"$"+key.toString("base64url");
 const now=Date.now();
 const saved=await env.DB.prepare("UPDATE muja_password_reset_grant_v2 SET consumed_at=?,pending_hash=? WHERE digest=? AND registration_id=? AND email=? AND session_version=? AND consumed_at IS NULL AND expires_at>? RETURNING digest").bind(now,hash,digest,id,row.email,row.session_version,now).first();
 return saved?.digest===digest;
 }catch{return false;}
}
