import {authenticateLegacyPassword} from "../_legacy-login.js";
import {authenticateLegacyGoogle} from "../_legacy-google-login.js";
import {prepareGoogleChallenge} from "../_legacy-google-nonce.js";
import {recoveryCookie,revokeRecoverySession,clearRecoveryCookie} from "../_legacy-session.js";
export async function onRequest({request,env}){
 const reply=(body,status=200,cookie)=>Response.json({...body,checkoutEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",...(cookie?{"Set-Cookie":cookie}:{})}});
 if(request.method!=="POST")return reply({ok:false,code:"METHOD_NOT_ALLOWED"},405);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return reply({ok:false,code:"ORIGIN_DENIED"},403);
 if(env.LEGACY_RECOVERY_ENABLED!=="true"||env.LEGACY_PILOT_ENABLED!=="true"||!env.DB)return reply({ok:false,code:"RECOVERY_DISABLED"},503);
 try{
 const reader=request.body?.getReader();if(!reader)return reply({ok:false},400);
 let size=0;const decoder=new TextDecoder();let raw="";
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>12000){await reader.cancel();return reply({ok:false},413);}raw+=decoder.decode(value,{stream:true});}
 const body=JSON.parse(raw+decoder.decode());
 if(body.action==="challenge"){
 const challenge=await prepareGoogleChallenge(env,request);
 return challenge?reply({ok:true,nonce:challenge.nonce,clientId:env.GOOGLE_CLIENT_ID,rebindEnabled:env.LEGACY_GOOGLE_REBIND_ENABLED==='true'},200,challenge.cookie):reply({ok:false},403);
 }
 if(body.action==="logout"){
 const cookies=(request.headers.get("Cookie")||"").split(";").map(s=>s.trim()).filter(s=>s.startsWith("__Host-muja_recovery="));
 const revoked=cookies.length===1&&await revokeRecoverySession(env,request,cookies[0].slice("__Host-muja_recovery=".length));
 return reply({ok:!!revoked},revoked?200:401,clearRecoveryCookie());
 }
 const token=body.action==="password"?await authenticateLegacyPassword(env,request,body.email,body.password):body.action==="google"?await authenticateLegacyGoogle(env,request,body.credential,body.nonce,body.password):null;
 return token?reply({ok:true,scope:"read-only"},200,recoveryCookie(token)):reply({ok:false,code:"AUTH_FAILED"},401);
 }catch{return reply({ok:false,code:"AUTH_UNAVAILABLE"},503);}
}
