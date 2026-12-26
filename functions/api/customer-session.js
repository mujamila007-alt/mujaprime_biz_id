import {readRecoveryDashboard} from "../_legacy-dashboard.js";
import {verifyRecoverySession} from "../_legacy-session.js";
import {memberLoginAllowed} from "../_legacy-pilot.js";

export async function onRequest({request,env}){
 const reply=(body,status)=>Response.json({...body,checkoutEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false,code:"METHOD_NOT_ALLOWED"},405);
 if(env.LEGACY_RECOVERY_ENABLED!=="true"||env.LEGACY_PILOT_ENABLED!=="true"||!env.DB)return reply({ok:false,code:"RECOVERY_DISABLED"},503);
 const cookies=(request.headers.get("Cookie")||"").split(";").map(s=>s.trim()).filter(s=>s.startsWith("__Host-muja_recovery="));
 if(cookies.length!==1)return reply({ok:false,code:"AUTH_REQUIRED"},401);
 const token=cookies[0].slice("__Host-muja_recovery=".length);
 // Dashboard verifies the session before reading and again after Turso returns.
 const dashboard=await readRecoveryDashboard(env,token);
 if(!dashboard){
  const session=await verifyRecoverySession(env,env.DB,token);
  if(!session||!memberLoginAllowed(env,session.id))return reply({ok:false,code:"AUTH_REQUIRED"},401);
 }
 return reply({ok:true,authenticated:true,scope:"read-only",dashboard:dashboard||null},200);
}
