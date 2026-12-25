import {prepareResetChallenge} from "../_legacy-reset-nonce.js";
import {issuePasswordReset} from "../_legacy-reset-issuer.js";
import {consumePasswordReset} from "../_legacy-password-reset.js";
import {clearRecoveryCookie} from "../_legacy-session.js";
// Fail closed unless LEGACY_PASSWORD_RESET_ENABLED is "true". The grant never leaves the server.
export async function onRequest({request,env}){
 const reply=(body,status=200,cookie)=>Response.json({...body,checkoutEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",...(cookie?{"Set-Cookie":cookie}:{})}});
 const enabled=env.LEGACY_PASSWORD_RESET_ENABLED==="true"&&env.LEGACY_GOOGLE_REBIND_ENABLED==="true"&&env.LEGACY_RECOVERY_ENABLED==="true"&&env.LEGACY_PILOT_ENABLED==="true"&&!!env.DB;
 if(request.method==="GET")return reply({ok:true,enabled});
 if(request.method!=="POST")return reply({ok:false,code:"METHOD_NOT_ALLOWED"},405);
 if(!enabled)return reply({ok:false,code:"RESET_DISABLED"},503);
 if(new URL(request.url).origin!=="https://www.mujaprime.biz.id"||request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("X-Muja-Reset")!=="1"||!/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))return reply({ok:false,code:"ORIGIN_DENIED"},403);
 try{
 const reader=request.body?.getReader();if(!reader)return reply({ok:false},400);
 let size=0,raw="";const decoder=new TextDecoder();
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>12000){await reader.cancel();return reply({ok:false},413);}raw+=decoder.decode(value,{stream:true});}
 const body=JSON.parse(raw+decoder.decode());
 if(body.action==="challenge"){
 const c=await prepareResetChallenge(env,request);
 return c?reply({ok:true,nonce:c.nonce,clientId:env.GOOGLE_CLIENT_ID},200,c.cookie):reply({ok:false,code:"RESET_DENIED"},403);
 }
 if(body.action!=="reset")return reply({ok:false,code:"BAD_REQUEST"},400);
 // Validate before the single-use nonce is spent.
 if(typeof body.password!=="string"||body.password.length<12||body.password.length>128)return reply({ok:false,code:"PASSWORD_LENGTH"},400);
 const grant=await issuePasswordReset(env,request,body.credential,body.nonce);
 if(!grant||!await consumePasswordReset(env,grant.id,grant.token,body.password))return reply({ok:false,code:"RESET_DENIED"},401);
 return reply({ok:true},200,clearRecoveryCookie());
 }catch{return reply({ok:false,code:"RESET_UNAVAILABLE"},503);}
}
