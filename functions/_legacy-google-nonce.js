import {Buffer} from "node:buffer";
const digest=async s=>Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))).toString("hex");
const valid=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{43}$/.test(s);
export async function issueGoogleNonce(db,browserSecret,now=Date.now()){
 if(!valid(browserSecret))throw Error("Invalid browser secret");
 const nonce=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
 await db.prepare("INSERT INTO muja_google_nonce(nonce_hash,browser_hash,expires_at) VALUES(?,?,?)").bind(await digest(nonce),await digest(browserSecret),now+300000).run();
 return nonce;
}
export async function consumeGoogleNonce(db,nonce,browserSecret,now=Date.now()){
 if(!valid(nonce)||!valid(browserSecret))return false;
 const row=await db.prepare("DELETE FROM muja_google_nonce WHERE nonce_hash=? AND browser_hash=? AND expires_at>? RETURNING nonce_hash").bind(await digest(nonce),await digest(browserSecret),now).first();
 return !!row;
}

export async function prepareGoogleChallenge(env,request,scope="login"){
 if(env.LEGACY_RECOVERY_ENABLED!=="true"||!env.DB||request.method!=="POST"||request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("X-Muja-Google")!=="1")return null;
 const {consumeLoginAttempt,consumeGlobalLoginAttempt}=await import("./_legacy-rate-limit.js");
 if(!await consumeLoginAttempt(env.DB,env,request,Date.now(),scope)||!await consumeGlobalLoginAttempt(env.DB,Date.now(),scope))return null;
 const browser=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
 const nonce=await issueGoogleNonce(env.DB,browser);
 return {nonce,cookie:"__Host-muja_google_nonce="+browser+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=300"};
}
export function readGoogleBrowserCookie(request){
 const matches=(request.headers.get("Cookie")||"").split(";").map(s=>s.trim()).filter(s=>s.startsWith("__Host-muja_google_nonce="));
 const value=matches.length===1?matches[0].slice("__Host-muja_google_nonce=".length):null;
 return valid(value)?value:null;
}
export async function cleanupExpiredGoogleNonces(db,now=Date.now()){
 if(!Number.isSafeInteger(now)||now<0)throw Error("Invalid time");
 return db.prepare("DELETE FROM muja_google_nonce WHERE nonce_hash IN (SELECT nonce_hash FROM muja_google_nonce WHERE expires_at<=? ORDER BY expires_at LIMIT 500)").bind(now).run();
}
