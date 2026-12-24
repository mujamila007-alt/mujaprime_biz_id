import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||!((hostname)=>hostname === "mujaprime-production-mujamila.aws-ap-southeast-1.turso.io")(u.hostname)||u.username||u.password||u.port||u.search||u.hash||u.pathname!==""&&u.pathname!=="/")return reply({ok:false,code:"DESTINATION_MISMATCH"},503);
 const result=await tursoExecute(env,[{sql:"SELECT m.name, p.name, p.type, p.pk FROM sqlite_schema m JOIN pragma_table_info(m.name) p WHERE m.type='table' AND m.name NOT LIKE 'sqlite_%' ORDER BY m.name,p.cid LIMIT 2000"}]);
 const rows=result[0]?.response?.result?.rows;
 if(!Array.isArray(rows))throw Error("invalid");
 return reply({ok:true,authoritative:false,columns:rows.map(r=>({table:r[0].value,column:r[1].value,type:r[2].value,primaryKey:Number(r[3].value)}))});
 }catch{return reply({ok:false,code:"SCHEMA_UNAVAILABLE"},503);}
}
