import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 let stage="TARGET";
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))throw Error("destination");
 const tables=["users","orders","order_items"];
 const schema={};
 for(const t of tables){
 stage="QUERY_"+t.toUpperCase();
 const result=await tursoExecute(env,[{sql:"PRAGMA table_info("+t+")"}]);
 stage="RESULT_"+t.toUpperCase();
 const rows=result[0]?.response?.result?.rows;
 if(!Array.isArray(rows))throw Error("shape");
 schema[t]=rows.map(r=>({name:r[1]?.value,type:r[2]?.value}));
 }
 return reply({ok:true,schema});
 }catch{return reply({ok:false,code:"SCHEMA_UNAVAILABLE_"+stage},503);}
}
