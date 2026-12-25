import {readAdminToken} from "../_admin-auth.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false,code:"RECOVERY_WRITE_HOLD"},405);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 return reply({ok:false,mode:"recovery",controlAvailable:false,activeBackend:null,temporaryReady:null,syncInProgress:null,code:"REPLICA_NOT_VERIFIED",readOnly:true,checkoutEnabled:false});
}
