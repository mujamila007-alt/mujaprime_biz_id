import {lookupFirebaseAccount} from "../_firebase-account.js";
import {readAdminToken} from "../_admin-auth.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(!await readAdminToken(request,env))return reply({ok:false,code:"ADMIN_REQUIRED"},401);
 try{
 let a;try{a=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON||"{}");}catch{throw Error("AUTH_JSON_INVALID");}
 const project=typeof a.project_id==="string"&&/^[a-z][a-z0-9-]{4,29}$/.test(a.project_id)?a.project_id:null;
 const uid=new URL(request.url).searchParams.get("uid");
 if(uid!==null){
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||project!=="shoppe-muja-prime"||project!==env.MP_FIREBASE_AUTH_PROJECT_ID)return reply({ok:false,code:"INVALID_LOOKUP_CONFIGURATION"},400);
 const account=await lookupFirebaseAccount(env,project,uid);
 return reply({ok:true,accountExists:!!account,accountEnabled:!!account&&!account.disabled,revocationMetadataAvailable:!!account,customerAccessEnabled:false,checkoutEnabled:false});
 }
 return reply({ok:true,serviceAccountProject:project,authProjectConfigured:!!env.MP_FIREBASE_AUTH_PROJECT_ID,projectsMatch:!!project&&project===env.MP_FIREBASE_AUTH_PROJECT_ID,authProjectVerified:false,customerAccessEnabled:false,checkoutEnabled:false});
 }catch(error){const allowed=new Set(["AUTH_JSON_INVALID","AUTH_KEY_INVALID","AUTH_SERVICE_ACCOUNT_MISMATCH","AUTH_OAUTH_UNAVAILABLE","AUTH_OAUTH_INVALID_GRANT","AUTH_OAUTH_INVALID_CLIENT","AUTH_OAUTH_INVALID_SCOPE","AUTH_OAUTH_UNAUTHORIZED_CLIENT","AUTH_OAUTH_INVALID_REQUEST","AUTH_OAUTH_HTTP_ERROR","AUTH_OAUTH_NETWORK_ERROR","AUTH_OAUTH_TIMEOUT","AUTH_OAUTH_FETCH_TYPE_ERROR","AUTH_OAUTH_REDIRECT_BLOCKED","AUTH_LOOKUP_UNAVAILABLE","AUTH_REVOCATION_UNKNOWN"]);return reply({ok:false,code:allowed.has(error?.message)?error.message:"CONFIG_UNAVAILABLE",customerAccessEnabled:false,checkoutEnabled:false},503);}
}
