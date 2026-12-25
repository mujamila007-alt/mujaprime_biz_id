import {readAdminToken} from "../_admin-auth.js";
import {probeGoogleKeys} from "../_legacy-google-token.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(new URL(request.url).origin!=="https://www.mujaprime.biz.id"||request.headers.get("X-Muja-Diagnostic")!=="1"||request.headers.get("Sec-Fetch-Site")==="cross-site")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 const result=await probeGoogleKeys();
 return reply(result,result.ok?200:503);
}
