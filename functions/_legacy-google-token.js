import {Buffer} from "node:buffer";
let cachedKeys=null,expires=0;
async function getKeys(kid,force=false,metrics=null,timeoutMs=8000){
 if(!force&&cachedKeys&&Date.now()<expires&&cachedKeys.some(k=>k.kid===kid))return cachedKeys;
 let res,data,last="JWKS_NETWORK";
 if(metrics)metrics.attempts=[];
 for(const mode of ["standard","minimal"]){
 const url="https://www.googleapis.com/oauth2/v3/certs";
 const attempt={endpoint:"v3",mode,upstreamStatus:null,exception:null};
 if(metrics){metrics.attempts.push(attempt);Object.assign(metrics,attempt);}
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
 res=await fetch(url,{redirect:"manual",signal:controller.signal,...(mode==="standard"?{headers:{Accept:"application/json"}}:{})});
 attempt.upstreamStatus=res.status;if(metrics)Object.assign(metrics,attempt);
 if(!res.ok){last="JWKS_HTTP";continue;}
 try{data=await res.json();}catch{last=controller.signal.aborted?"JWKS_TIMEOUT":"JWKS_JSON";continue;}
 if(!Array.isArray(data?.keys)||!data.keys.length||data.keys.length>32||data.keys.some(k=>!k||typeof k!=="object")){last="JWKS_FORMAT";continue;}
 last=null;break;
 }catch(error){last=controller.signal.aborted?"JWKS_TIMEOUT":"JWKS_NETWORK";attempt.category=error?.name==="TypeError"?(/abort|signal/i.test(error.message||"")?"SIGNAL":/redirect/i.test(error.message||"")?"REDIRECT":/fetch|network|connect|dns|tls/i.test(error.message||"")?"TRANSPORT":"OTHER"):"OTHER";attempt.exception=["TypeError","AbortError","NetworkError","Error","NotSupportedError"].includes(error?.name)?error.name:"Other";if(metrics)Object.assign(metrics,attempt);}finally{attempt.reason=last||"JWKS_OK";clearTimeout(timer);}
 }
 if(last)throw new Error(last);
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
 }catch(error){return fail(stage==="JWKS_UNAVAILABLE"&&["JWKS_NETWORK","JWKS_TIMEOUT","JWKS_HTTP","JWKS_JSON","JWKS_FORMAT"].includes(error?.message)?error.message:stage);}
}

export async function probeGoogleKeys(timeoutMs=8000){
 const start=Date.now(),metrics={upstreamStatus:null};
 try{
 const keys=await getKeys(null,true,metrics,timeoutMs);
 const candidates=keys.filter(k=>k.kty==="RSA"&&k.alg==="RS256"&&k.use==="sig"&&typeof k.kid==="string");
 if(!candidates.length)return {ok:false,reason:"JWKS_KEY",...metrics,elapsedMs:Date.now()-start};
 try{await crypto.subtle.importKey("jwk",candidates[0],{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);}catch{return {ok:false,reason:"SIGNATURE_RUNTIME",...metrics,elapsedMs:Date.now()-start};}
 return {ok:true,reason:"JWKS_OK",...metrics,elapsedMs:Date.now()-start};
 }catch(e){return {ok:false,reason:["JWKS_NETWORK","JWKS_TIMEOUT","JWKS_HTTP","JWKS_JSON","JWKS_FORMAT"].includes(e?.message)?e.message:"JWKS_UNAVAILABLE",...metrics,elapsedMs:Date.now()-start};}
}
