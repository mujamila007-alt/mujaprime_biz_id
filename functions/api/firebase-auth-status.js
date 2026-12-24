import {readAdminToken} from "../_admin-auth.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(!await readAdminToken(request,env))return reply({ok:false,code:"ADMIN_REQUIRED"},401);
 try{
 const a=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON||"{}");
 const project=typeof a.project_id==="string"&&/^[a-z][a-z0-9-]{4,29}$/.test(a.project_id)?a.project_id:null;
 return reply({ok:true,serviceAccountProject:project,authProjectConfigured:!!env.MP_FIREBASE_AUTH_PROJECT_ID,projectsMatch:!!project&&project===env.MP_FIREBASE_AUTH_PROJECT_ID,authProjectVerified:false,customerAccessEnabled:false,checkoutEnabled:false});
 }catch{return reply({ok:false,code:"CONFIG_UNAVAILABLE"},503);}
}
