import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
export function compareIds(d1, turso, firestore){
 const sets=[d1,turso,firestore].map(list=>{
  if(!Array.isArray(list)||list.length>3000||list.some(id=>typeof id!=="string"||!id||id.length>1500)||new Set(list).size!==list.length)throw Error("Invalid ID set");
  return new Set(list);
 });
 const [d,t,f]=sets;
 return {d1Accounts:d.size,tursoCustomers:t.size,firestoreRegistrations:f.size,exactTripleMatches:[...d].filter(id=>t.has(id)&&f.has(id)).length,d1WithoutTurso:[...d].filter(id=>!t.has(id)).length,d1WithoutFirestore:[...d].filter(id=>!f.has(id)).length,tursoWithoutD1:[...t].filter(id=>!d.has(id)).length,tursoWithoutFirestore:[...t].filter(id=>!f.has(id)).length};
}
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json({...body,readOnly:true,ownershipVerified:false,customerAccessEnabled:false,checkoutEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(new URL(request.url).origin!=="https://mujaprime-biz-id.pages.dev")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))throw Error();
 const d=await env.DB.prepare("SELECT registration_id FROM muja_member_auth WHERE status='active' LIMIT 3001").all();
 const t=await tursoExecute(env,[{sql:"SELECT id FROM users LIMIT 3001"}]);
 const rows=t[0]?.response?.result?.rows;
 if(!d.success||!Array.isArray(rows))throw Error();
 const d1=d.results.map(x=>x.registration_id),turso=rows.map(x=>{if(x[0]?.type!=="text")throw Error();return x[0].value;});
 // Firestore source is deliberately not queried until its ID-only reader is tested.
 const counts=compareIds(d1,turso,[]);
 return reply({ok:true,stage:"D1_TURSO_ONLY",d1Accounts:counts.d1Accounts,tursoCustomers:counts.tursoCustomers,exactD1TursoMatches:d1.length-counts.d1WithoutTurso,d1WithoutTurso:counts.d1WithoutTurso,tursoWithoutD1:counts.tursoWithoutD1,firestoreVerified:false});
 }catch{return reply({ok:false,code:"RECONCILIATION_UNAVAILABLE"},503);}
}
