import {readGoogleStage} from "../_legacy-google-runtime.js";
import {readAdminToken} from "../_admin-auth.js";
import {diagnoseRegistrationOwnership} from "../_legacy-ownership.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(new URL(request.url).origin!=="https://www.mujaprime.biz.id"||(request.headers.get("Origin")!==null&&request.headers.get("Origin")!==new URL(request.url).origin)||request.headers.get("X-Muja-Diagnostic")!=="1"||request.headers.get("Sec-Fetch-Site")==="cross-site")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 let stage="D1_BINDING";
 try{
 if(!env.DB)return reply({ok:false,code:stage},503);
 stage="D1_QUERY";
 const rows=await env.DB.prepare("SELECT a.registration_id,a.email,a.status,a.locked_until,a.session_version,CASE WHEN b.registration_id IS NULL THEN 0 ELSE 1 END AS binding_present FROM muja_member_auth a JOIN muja_legacy_google_binding b ON a.registration_id=b.registration_id LIMIT 2").all();
 if(!rows.success||rows.results.length!==1)return reply({ok:false,code:"PILOT_BINDING_COUNT"},409);
 const row=rows.results[0];
 stage="TURSO_OWNERSHIP";
 return reply({ok:true,status:row.status,locked:row.locked_until>Date.now(),bindingPresent:row.binding_present===1,sessionVersionValid:Number.isSafeInteger(row.session_version)&&row.session_version>=1,ownership:await diagnoseRegistrationOwnership(env,row),runtime:await readGoogleStage(env.DB),readOnly:true});
 }catch{return reply({ok:false,code:stage},503);}
}
