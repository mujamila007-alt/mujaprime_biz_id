import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(new URL(request.url).origin!=="https://mujaprime-biz-id.pages.dev")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 const start=Date.now();let phase="CONFIG";
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname)||!env.TURSO_AUTH_TOKEN)return reply({ok:false,phase},503);
 phase="SELECT";const result=await tursoExecute(env,[{sql:"SELECT COUNT(*) FROM products"},{sql:"SELECT COUNT(*) FROM sqlite_schema WHERE type='trigger' AND tbl_name='products'"}]);
 const count=Number(result[0]?.response?.result?.rows?.[0]?.[0]?.value),triggers=Number(result[1]?.response?.result?.rows?.[0]?.[0]?.value);
 if(!Number.isSafeInteger(count)||!Number.isSafeInteger(triggers))throw Error("result");
 phase="INTEGER_BIND";const probe=await tursoExecute(env,[{sql:"SELECT typeof(?), ?",args:[2342,2342]}]);const row=probe[0]?.response?.result?.rows?.[0];const integerBinding=row?.[0]?.value==="integer"&&String(row?.[1]?.value)==="2342";if(!integerBinding)return reply({ok:false,phase},503);
 return reply({ok:true,integerBinding,writePermissionVerified:false,readOnly:true,products:count,productTriggers:triggers,elapsedMs:Date.now()-start,adminWriteFlag:env.MP_ADMIN_PRODUCT_WRITE_ENABLED==="true",checkoutEnabled:false});
 }catch{return reply({ok:false,phase,elapsedMs:Date.now()-start},503);}
}
