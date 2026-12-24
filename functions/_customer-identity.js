import {lookupFirebaseAccount} from "./_firebase-account.js";
// Fail closed until an explicit production Auth project and verified UID bindings exist.
export async function verifyCustomerIdentity({request,env}){
 const reply=(body,status=200)=>Response.json({...body,checkoutEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false,code:"METHOD_NOT_ALLOWED"},405);
 const project=env.MP_FIREBASE_AUTH_PROJECT_ID;
 const token=/^Bearer ([A-Za-z0-9_.-]{1,8192})$/.exec(request.headers.get("Authorization")||"")?.[1];
 if(!token)return reply({ok:false,code:"AUTH_REQUIRED"},401);
 if(project!=="shoppe-muja-prime")return reply({ok:false,code:"AUTH_PROJECT_UNVERIFIED"},503);
 try{
 const parts=token.split(".");if(parts.length!==3)return reply({ok:false,code:"INVALID_TOKEN"},401);
 const decode=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
 const parse=s=>JSON.parse(new TextDecoder().decode(decode(s)));
 const h=parse(parts[0]),p=parse(parts[1]),now=Math.floor(Date.now()/1000);
 if(h.alg!=="RS256"||typeof h.kid!=="string"||p.aud!==project||p.iss!=="https://securetoken.google.com/"+project||typeof p.sub!=="string"||!p.sub||p.sub.length>128||!Number.isInteger(p.exp)||p.exp<=now||!Number.isInteger(p.iat)||p.iat>now||!Number.isInteger(p.auth_time)||p.auth_time>now)return reply({ok:false,code:"INVALID_TOKEN"},401);
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),15000);
 let keys;try{keys=await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",{signal:controller.signal,redirect:"manual"});}finally{clearTimeout(timer);}
 if(!keys.ok)throw Error();
 const jwk=(await keys.json()).keys.find(k=>k.kid===h.kid&&k.kty==="RSA");
 if(!jwk)return reply({ok:false,code:"INVALID_TOKEN"},401);
 const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decode(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1])))return reply({ok:false,code:"INVALID_TOKEN"},401);
 const account=await lookupFirebaseAccount(env,project,p.sub);
 if(!account||account.disabled||p.auth_time<account.validSince)return reply({ok:false,code:"AUTH_REVOKED"},401);
 // Verified binding audit remains mandatory before serving private records.
 return {uid:p.sub,email:typeof p.email==="string"&&p.email_verified===true&&account.email===p.email?p.email:null};
 }catch{return reply({ok:false,code:"AUTH_VERIFICATION_UNAVAILABLE"},503);}
}
