import {randomBytes,createHash} from "node:crypto";
import {consumeLoginAttempt,consumeGlobalLoginAttempt} from "./_legacy-rate-limit.js";
const valid=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{43}$/.test(s);
const digest=s=>createHash("sha256").update("muja-reset-nonce-v1:"+s).digest("hex");
export async function prepareResetChallenge(env,request){
 if(env.LEGACY_PASSWORD_RESET_ENABLED!=="true"||env.LEGACY_GOOGLE_REBIND_ENABLED!=="true"||!env.DB||request.method!=="POST"||new URL(request.url).origin!=="https://www.mujaprime.biz.id"||request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("X-Muja-Reset")!=="1")return null;
 try{
 if(!await consumeLoginAttempt(env.DB,env,request,Date.now(),"reset")||!await consumeGlobalLoginAttempt(env.DB,Date.now(),"reset"))return null;
 const nonce=randomBytes(32).toString("base64url"),browser=randomBytes(32).toString("base64url");
 await env.DB.prepare("INSERT INTO muja_reset_nonce VALUES(?,?,?)").bind(digest(nonce),digest(browser),Date.now()+300000).run();
 return {nonce,cookie:"__Host-muja_reset_nonce="+browser+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=300"};
 }catch{return null;}
}
export async function consumeResetNonce(db,nonce,request){
 const cookies=(request.headers.get("Cookie")||"").split(";").map(s=>s.trim()).filter(s=>s.startsWith("__Host-muja_reset_nonce="));
 const browser=cookies.length===1?cookies[0].slice("__Host-muja_reset_nonce=".length):null;
 if(!valid(nonce)||!valid(browser))return false;
 return !!await db.prepare("DELETE FROM muja_reset_nonce WHERE nonce_hash=? AND browser_hash=? AND expires_at>? RETURNING nonce_hash").bind(digest(nonce),digest(browser),Date.now()).first();
}
