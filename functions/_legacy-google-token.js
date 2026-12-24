import {Buffer} from "node:buffer";
export async function verifyGoogleIdentity(env,credential,now=Math.floor(Date.now()/1000)){
 try{
 const aud=env.GOOGLE_CLIENT_ID;
 if(typeof aud!=="string"||! /^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(aud)||typeof credential!=="string"||credential.length>8192||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(credential))return null;
 const [h,p,s]=credential.split("."),header=JSON.parse(Buffer.from(h,"base64url")),claims=JSON.parse(Buffer.from(p,"base64url"));
 if(header.alg!=="RS256"||typeof header.kid!=="string"||!header.kid||header.kid.length>128||header.crit!==undefined)return null;
 if(!["accounts.google.com","https://accounts.google.com"].includes(claims.iss)||claims.aud!==aud||(claims.azp!==undefined&&claims.azp!==aud)||!Number.isSafeInteger(claims.exp)||claims.exp<=now||!Number.isSafeInteger(claims.iat)||claims.iat>now+60||claims.exp<=claims.iat||claims.exp-claims.iat>7200||(claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||claims.nbf>now))||claims.email_verified!==true||typeof claims.email!=="string"||!claims.email||claims.email.length>320||typeof claims.sub!=="string"||!claims.sub||claims.sub.length>255)return null;
 const res=await fetch("https://www.googleapis.com/oauth2/v3/certs",{redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!res.ok)return null;
 const data=await res.json(),matches=data.keys?.filter(k=>k.kid===header.kid&&k.kty==="RSA"&&k.alg==="RS256"&&k.use==="sig");
 if(matches?.length!==1)return null;
 const key=await crypto.subtle.importKey("jwk",matches[0],{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,Buffer.from(s,"base64url"),new TextEncoder().encode(h+"."+p)))return null;
 return {sub:claims.sub,email:claims.email.trim().toLowerCase(),email_verified:true};
 }catch{return null;}
}
