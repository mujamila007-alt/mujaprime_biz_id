import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))throw Error("destination");
 const tables=["users","orders","order_items"];
 const result=await tursoExecute(env,tables.map(t=>({sql:"SELECT name,type FROM pragma_table_info(?) ORDER BY cid",args:[t]})));
 const schema=Object.fromEntries(tables.map((t,i)=>{const rows=result[i]?.response?.result?.rows;if(!Array.isArray(rows)||!rows.length)throw Error("schema");return [t,rows.map(r=>({name:r[0]?.value,type:r[1]?.value}))];}));
 return reply({ok:true,schema});
 }catch{return reply({ok:false,code:"SCHEMA_UNAVAILABLE"},503);}
}
