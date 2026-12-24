import {readAdminToken} from "../_admin-auth.js";
import {verifyLegacyPassword} from "../_legacy-password.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json({...body,customerAccessEnabled:false,checkoutEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="POST")return reply({ok:false},405);
 const origin="https://mujaprime-biz-id.pages.dev";
 if(new URL(request.url).origin!==origin||request.headers.get("Origin")!==origin||request.headers.get("X-Muja-Diagnostic")!=="1")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 const start=Date.now();
 const ok=await verifyLegacyPassword("synthetic-runtime-only","scrypt$16384$8$1$BwcHBwcHBwcHBwcHBwcHBw$MP1zgG4Tz5UPn7mqh9kKDVfXQkw3kkQERjFOQrg1AgWDGDisSbaWnLrQgXn3L-ikgLMojfp_uIzgPO1gdim0wg");
 return reply({ok,elapsedMs:Date.now()-start,synthetic:true},ok?200:503);
}
