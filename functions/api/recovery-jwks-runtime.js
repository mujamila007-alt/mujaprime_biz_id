import {readAdminToken} from "../_admin-auth.js";
import {probeGoogleKeys} from "../_legacy-google-token.js";
// Diagnostic only: never consume these responses as authentication keys.
export async function isolateFetch(timeoutMs=3000){
 const results=[];
 for(const mode of ["signal-only","redirect-only","bare"]){
 const controller=new AbortController();let timer;
 try{
 const options=mode==="signal-only"?{signal:controller.signal}:mode==="redirect-only"?{redirect:"manual"}:{};
 const response=await Promise.race([fetch("https://www.googleapis.com/oauth2/v3/certs",options),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error("PROBE_TIMEOUT"));},timeoutMs);})]);
 results.push({mode,status:response.status,reason:"HTTP_RESPONSE"});
 if(response.body)await response.body.cancel().catch(()=>{});
 }catch(e){results.push({mode,status:null,reason:e?.message==="PROBE_TIMEOUT"||controller.signal.aborted?"TIMEOUT":e?.name==="TypeError"?"TYPE_ERROR":"OTHER"});}
 finally{clearTimeout(timer);}
 }
 return results;
}
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(new URL(request.url).origin!=="https://www.mujaprime.biz.id"||request.headers.get("X-Muja-Diagnostic")!=="1"||request.headers.get("Sec-Fetch-Site")==="cross-site")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 const result=await probeGoogleKeys();
 if(!result.ok)result.isolation=await isolateFetch();
 return reply(result,result.ok?200:503);
}
