import {Buffer} from "node:buffer";
const AGE=900;
const enc=new TextEncoder();
async function key(env){
 if(typeof env.AUTH_SECRET!=="string"||env.AUTH_SECRET.length<24)throw Error("Missing secret");
 return crypto.subtle.importKey("raw",enc.encode(env.AUTH_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
const b64=v=>Buffer.from(v).toString("base64url");
const input=b=>enc.encode("muja-recovery-session-v1:"+b);
export async function createRecoverySession(env,id,version,now=Math.floor(Date.now()/1000)){
 if(typeof id!=="string"||!id||id.length>220||!Number.isSafeInteger(version)||version<1)throw Error("Invalid session");
 const body=b64(JSON.stringify({id,version,iat:now,exp:now+AGE,scope:"read-only"}));
 return body+"."+b64(await crypto.subtle.sign("HMAC",await key(env),input(body)));
}
export async function verifyRecoverySession(env,db,token,now=Math.floor(Date.now()/1000)){
 try{
 if(typeof token!=="string"||token.length>2048||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token))return null;
 const [body,sig]=token.split(".");
 if(!await crypto.subtle.verify("HMAC",await key(env),Buffer.from(sig,"base64url"),input(body)))return null;
 const p=JSON.parse(Buffer.from(body,"base64url").toString());
 if(p.scope!=="read-only"||typeof p.id!=="string"||!p.id||p.id.length>220||!Number.isSafeInteger(p.version)||p.version<1||!Number.isSafeInteger(p.iat)||p.iat>now||p.exp!==p.iat+AGE||p.exp<=now)return null;
 const row=await db.prepare("SELECT registration_id,session_version FROM muja_member_auth WHERE registration_id=? AND session_version=? AND status='active' AND (locked_until IS NULL OR locked_until<=?)").bind(p.id,p.version,now*1000).first();
 return row?.registration_id===p.id&&row.session_version===p.version?{id:p.id,scope:"read-only"}:null;
 }catch{return null;}
}
export function recoveryCookie(token){return "__Host-muja_recovery="+token+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+AGE;}

export async function revokeRecoverySession(env,request,token){
 try{
 if(env.LEGACY_RECOVERY_ENABLED!=="true"||!env.DB||request.method!=="POST"||request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("X-Muja-Logout")!=="1")return false;
 const session=await verifyRecoverySession(env,env.DB,token);if(!session)return false;
 const payload=JSON.parse(Buffer.from(token.split(".")[0],"base64url").toString());
 const row=await env.DB.prepare("UPDATE muja_member_auth SET session_version=session_version+1 WHERE registration_id=? AND session_version=? AND status='active' RETURNING session_version").bind(session.id,payload.version).first();
 return !!row;
 }catch{return false;}
}
export function clearRecoveryCookie(){return "__Host-muja_recovery=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0";}
