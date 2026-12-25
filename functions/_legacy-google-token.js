import {Buffer} from "node:buffer";
let cachedKeys=null,expires=0;
async function getKeys(kid){
 if(cachedKeys&&Date.now()<expires&&cachedKeys.some(k=>k.kid===kid))return cachedKeys;
 const res=await fetch("https://www.googleapis.com/oauth2/v3/certs",{redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw Error("JWKS unavailable");
 const data=await res.json();if(!Array.isArray(data.keys)||data.keys.length>32)throw Error("Invalid JWKS");
 const age=Number(/(?:^|,)\s*max-age=(\d+)/i.exec(res.headers.get("Cache-Control")||"")?.[1]||0);
 const policy=res.headers.get("Cache-Control")||"";
 cachedKeys=data.keys;expires=Date.now()+(/(?:^|,)\s*(?:no-store|no-cache)(?:,|$)/i.test(policy)?0:Math.min(age,300)*1000);return cachedKeys;
}
export async function verifyGoogleIdentity(env,credential,now=Math.floor(Date.now()/1000),expectedNonce=null,diagnostic=null){
 const fail=reason=>{if(diagnostic)diagnostic.reason=reason;return null;};
 let stage="TOKEN_FORMAT";
 try{
 const aud=env.GOOGLE_CLIENT_ID;
 if(typeof aud!=="string"||! /^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(aud)||typeof credential!=="string"||credential.length>8192||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(credential))return fail("TOKEN_FORMAT");
 const [h,p,s]=credential.split("."),header=JSON.parse(Buffer.from(h,"base64url")),claims=JSON.parse(Buffer.from(p,"base64url"));
 if(header.alg!=="RS256"||typeof header.kid!=="string"||!header.kid||header.kid.length>128||header.crit!==undefined)return fail("TOKEN_HEADER");
 if(claims.aud!==aud||(claims.azp!==undefined&&claims.azp!==aud))return fail("TOKEN_AUDIENCE");
 if(!["accounts.google.com","https://accounts.google.com"].includes(claims.iss)||claims.aud!==aud||(claims.azp!==undefined&&claims.azp!==aud)||!Number.isSafeInteger(claims.exp)||claims.exp<=now||!Number.isSafeInteger(claims.iat)||claims.iat>now+60||claims.exp<=claims.iat||claims.exp-claims.iat>7200||(claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||claims.nbf>now))||claims.email_verified!==true||typeof claims.email!=="string"||!claims.email||claims.email.length>320||typeof claims.sub!=="string"||!claims.sub||claims.sub.length>255)return fail("TOKEN_CLAIMS");
 if(expectedNonce!==null&&(typeof expectedNonce!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(expectedNonce)||claims.nonce!==expectedNonce))return fail("TOKEN_NONCE");
 stage="JWKS_UNAVAILABLE";
 const matches=(await getKeys(header.kid)).filter(k=>k.kid===header.kid&&k.kty==="RSA"&&k.alg==="RS256"&&k.use==="sig");
 if(matches?.length!==1)return fail("JWKS_KEY");
 stage="SIGNATURE_RUNTIME";
 const key=await crypto.subtle.importKey("jwk",matches[0],{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,Buffer.from(s,"base64url"),new TextEncoder().encode(h+"."+p)))return fail("TOKEN_SIGNATURE");
 return {sub:claims.sub,email:claims.email.trim().toLowerCase(),email_verified:true};
 }catch{return fail(stage);}
}
