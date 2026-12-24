import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
const queries={
 summary:"SELECT (SELECT count(*) FROM products),(SELECT count(*) FROM products WHERE active=1),(SELECT count(*) FROM users),(SELECT count(*) FROM users WHERE active=1),(SELECT coalesce(sum(points),0) FROM users),(SELECT count(*) FROM orders),(SELECT coalesce(sum(amount),0) FROM orders)",
 activity:"SELECT strftime('%Y-%m',created,'unixepoch') AS month,count(*),sum(amount) FROM orders GROUP BY month ORDER BY month DESC LIMIT 12",
 stock:"SELECT count(*),coalesce(sum(stock),0),coalesce(sum(CASE WHEN stock=0 THEN 1 ELSE 0 END),0) FROM products WHERE active=1",
 reconciliation:"SELECT count(*),coalesce(sum(CASE WHEN EXISTS(SELECT 1 FROM identities i WHERE i.user_id=users.id AND i.provider='firebase') THEN 1 ELSE 0 END),0) FROM users",
 customers:"SELECT id,name,email,whatsapp,active,points FROM users ORDER BY id LIMIT 51 OFFSET ?",
 orders:"SELECT o.id,p.name,o.qty,o.amount,o.state FROM orders o LEFT JOIN products p ON p.id=o.product ORDER BY o.created DESC,o.id LIMIT 51 OFFSET ?"
};
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json({...body,checkoutEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))return reply({ok:false},503);
 const q=new URL(request.url).searchParams,view=q.get("view")||"summary",page=Number(q.get("page")||0);
 if(!Object.hasOwn(queries,view)||!Number.isSafeInteger(page)||page<0||page>10000)return reply({ok:false},400);
 const result=await tursoExecute(env,[{sql:queries[view],args:["customers","orders"].includes(view)?[String(page*50)]:[]}]);
 const rows=result[0]?.response?.result?.rows;if(!Array.isArray(rows))throw Error();
 const values=rows.map(row=>row.map(c=>c.type==="null"?null:c.value));
 return reply({ok:true,view,rows:values.slice(0,50),hasMore:values.length>50,authoritative:false});
 }catch{return reply({ok:false,code:"TURSO_UNAVAILABLE"},503);}
}
