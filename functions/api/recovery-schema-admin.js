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
 const tables=["users","orders","order_items","legacy_point_history","point_products"];
 const schema={};
 for(const t of tables){
 stage="QUERY_"+t.toUpperCase();
 const result=await tursoExecute(env,[{sql:"PRAGMA table_info("+t+")"}]);
 stage="RESULT_"+t.toUpperCase();
 const rows=result[0]?.response?.result?.rows;
 if(!Array.isArray(rows))throw Error("shape");
 schema[t]=rows.map(r=>({name:r[1]?.value,type:r[2]?.value}));
 }
 if(new URL(request.url).searchParams.get("audit")!=="1")return reply({ok:true,schema});
 if(request.headers.get("X-Muja-Diagnostic")!=="1")return reply({ok:false},403);
 // Counts only. Negative balances are review signals, not proof of corruption.
 const checks={
  missingIdentity:"SELECT count(*) FROM users WHERE id IS NULL OR trim(id)='' OR email IS NULL OR trim(email)=''",
  duplicateEmailGroups:"SELECT count(*) FROM (SELECT lower(trim(email)) FROM users WHERE trim(email)<>'' GROUP BY lower(trim(email)) HAVING count(*)>1)",
  orphanIdentities:"SELECT count(*) FROM identities i LEFT JOIN users u ON i.user_id=u.id WHERE u.id IS NULL",
  balancesToReview:"SELECT count(*) FROM users WHERE typeof(balance) NOT IN ('integer','real') OR balance<0",
  pointsToReview:"SELECT count(*) FROM users WHERE typeof(points) NOT IN ('integer','real') OR points<0",
  orphanOrders:"SELECT count(*) FROM orders o LEFT JOIN users u ON o.user_id=u.id WHERE u.id IS NULL",
  ordersToReview:"SELECT count(*) FROM orders WHERE qty IS NULL OR qty<=0 OR amount IS NULL OR amount<0 OR created IS NULL OR state IS NULL"
 };
 const audit={};
 try{
  const results=await tursoExecute(env,Object.values(checks).map(sql=>({sql})));
  for(const [i,name] of Object.keys(checks).entries()){
   const cell=results[i]?.response?.result?.rows?.[0]?.[0];
   if(cell?.type!=="integer"||!/^\d+$/.test(cell.value)||!Number.isSafeInteger(Number(cell.value)))throw Error("count");
   audit[name]=Number(cell.value);
  }
 }catch{return reply({ok:true,schema,audit:null,code:"AUDIT_UNAVAILABLE"});}
 // Metadata only. An observed table name is never used as a query parameter.
 let rewardTables=null;
 try{
  const result=await tursoExecute(env,[{sql:"SELECT name FROM sqlite_master WHERE type='table' AND name<>'checkpoints' AND (lower(name) LIKE '%poin%' OR lower(name) LIKE '%redeem%' OR lower(name) LIKE '%reward%' OR lower(name) LIKE '%redemption%') ORDER BY name LIMIT 30"}]);
  const rows=result[0]?.response?.result?.rows;
  if(Array.isArray(rows))rewardTables=rows.map(r=>r[0]?.value).filter(v=>typeof v==="string"&&/^[a-zA-Z0-9_]{1,80}$/.test(v));
 }catch{}
 let inventory=null;
 try{
  const fields=["customers","points","nonzeroBalances","orders","historyRows","rewardProducts","embeddedImages","otherImages","emptyImages"];
  const sql=`SELECT (SELECT count(*) FROM users), (SELECT sum(points) FROM users),
    (SELECT count(*) FROM users WHERE balance<>0), (SELECT count(*) FROM orders),
    (SELECT count(*) FROM legacy_point_history), (SELECT count(*) FROM point_products),
    sum(CASE WHEN image LIKE 'data:image/%' THEN 1 ELSE 0 END),
    sum(CASE WHEN image IS NOT NULL AND image NOT LIKE 'data:image/%' THEN 1 ELSE 0 END),
    sum(CASE WHEN image IS NULL THEN 1 ELSE 0 END)
    FROM (SELECT coalesce(nullif(d.public_image,''),nullif(p.image,'')) image
          FROM products p LEFT JOIN catalog_details d ON d.product=p.id)`;
  const cells=(await tursoExecute(env,[{sql}]))[0]?.response?.result?.rows?.[0];
  if(cells?.length===fields.length&&cells.every(c=>c.type==="integer"&&Number.isSafeInteger(Number(c.value))))
   inventory=Object.fromEntries(fields.map((k,i)=>[k,Number(cells[i].value)]));
 }catch{}
 let historyChecks=null;
 try{
  const sql=`SELECT match_status,count(*),count(u.id),count(o.id),
    sum(CASE WHEN o.user_id=h.user_id AND u.id IS NOT NULL THEN 1 ELSE 0 END),
    sum(CASE WHEN h.points_added<0 THEN 1 ELSE 0 END)
    FROM legacy_point_history h LEFT JOIN users u ON u.id=h.user_id
    LEFT JOIN orders o ON o.id=h.original_order_id
    GROUP BY match_status ORDER BY match_status LIMIT 30`;
  const rows=(await tursoExecute(env,[{sql}]))[0]?.response?.result?.rows;
  if(Array.isArray(rows))historyChecks=rows.map(row=>{
   if(row.length!==6||row.slice(1).some(c=>c.type!=="integer"||!/^\d+$/.test(c.value)||!Number.isSafeInteger(Number(c.value))))throw Error("count");
   const [records,linkedUsers,linkedOrders,sameOwner,negativeChanges]=row.slice(1).map(c=>Number(c.value));
   const status=/^[a-z_]{1,48}$/i.test(row[0]?.value||"")?row[0].value:"unknown";
   return {status,records,linkedUsers,linkedOrders,sameOwner,negativeChanges};
  });
 }catch{}
 return reply({ok:true,schema,audit,rewardTables,inventory,historyChecks,readOnly:true,checkoutEnabled:false});
 }catch{return reply({ok:false,code:"SCHEMA_UNAVAILABLE_"+stage},503);}
}
