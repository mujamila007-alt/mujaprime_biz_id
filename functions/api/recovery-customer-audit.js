import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json({...body,checkoutEnabled:false,readOnly:true},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(new URL(request.url).origin!=="https://mujaprime-biz-id.pages.dev")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))throw Error();
 const queries={customers:"SELECT count(*) FROM users",activeCustomers:"SELECT count(*) FROM users WHERE active=1",firebaseBindings:"SELECT count(*) FROM identities WHERE provider='firebase'",orphanBindings:"SELECT count(*) FROM identities i LEFT JOIN users u ON u.id=i.user_id WHERE i.provider='firebase' AND u.id IS NULL",duplicateEmails:"SELECT count(*) FROM (SELECT lower(trim(email)) FROM users WHERE email IS NOT NULL AND trim(email)<>'' GROUP BY lower(trim(email)) HAVING count(*)>1)",unboundCustomers:"SELECT count(*) FROM users u WHERE NOT EXISTS(SELECT 1 FROM identities i WHERE i.user_id=u.id AND i.provider='firebase')"};
 const results=await tursoExecute(env,Object.values(queries).map(sql=>({sql})));
 const counts={};Object.keys(queries).forEach((k,i)=>{const cell=results[i]?.response?.result?.rows?.[0]?.[0];if(cell?.type!=="integer"||!/^\d+$/.test(String(cell.value))||!Number.isSafeInteger(Number(cell.value)))throw Error();counts[k]=Number(cell.value);});
 return reply({ok:true,...counts,ownershipVerified:false,customerAccessEnabled:false});
 }catch{return reply({ok:false,code:"AUDIT_UNAVAILABLE"},503);}
}
