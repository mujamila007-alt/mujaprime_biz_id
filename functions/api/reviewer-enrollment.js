import {readAdminToken} from "../_admin-auth.js";
import {prepareReviewerEnrollment} from "../_reviewer-enrollment-challenge.js";
import {verifyReviewerEnrollmentProof} from "../_reviewer-enrollment.js";
export async function onRequest({request,env}){
 const reply=(body,status=200,extra={})=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",...extra}});
 const origin="https://www.mujaprime.biz.id";
 if(new URL(request.url).origin!==origin)return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 if(request.method==="GET")return reply({ok:true,enabled:env.OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED==="true"});
 if(request.method!=="POST")return reply({ok:false},405);
 if(env.OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED!=="true")return reply({ok:false},503);
 if(request.headers.get("Origin")!==origin||request.headers.get("X-Muja-Diagnostic")!=="1")return reply({ok:false},403);
 try{
 const reader=request.body?.getReader();if(!reader)return reply({ok:false},400);
 let size=0,parts=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>12000){await reader.cancel();return reply({ok:false},413);}parts.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
 const body=JSON.parse(new TextDecoder().decode(bytes));
 if(body.action==="challenge"){const c=await prepareReviewerEnrollment(env,request);return c?reply({ok:true,clientId:c.clientId,nonce:c.nonce},200,{"Set-Cookie":c.cookie}):reply({ok:false},403);}
 if(body.action==="verify"){const diagnostic={};const proof=await verifyReviewerEnrollmentProof(env,request,body.credential,body.nonce,diagnostic);return reply(proof?{ok:true}:{ok:false,reason:diagnostic.reason||"VERIFICATION_FAILED"},proof?200:403,{"Set-Cookie":"__Host-muja_reviewer_nonce=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0"});}
 return reply({ok:false},400);
 }catch{return reply({ok:false},400);}
}
