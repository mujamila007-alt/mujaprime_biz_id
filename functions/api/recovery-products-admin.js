import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))throw Error("destination");
 const result=await tursoExecute(env,[{sql:"SELECT p.id,p.name,coalesce(c.name,p.category),p.description,CASE WHEN coalesce(nullif(d.public_image,''),p.image) IS NOT NULL THEN 1 ELSE NULL END,p.kind,p.price,p.stock,p.active,p.parent,p.duration,p.terms,d.sold,d.reward,d.old_price,d.discount,json_extract(d.public_fields,'$.order'),json_extract(d.public_fields,'$.productType'),json_extract(d.public_fields,'$.guideUrl'),json_extract(d.public_fields,'$.groupName'),json_extract(d.public_fields,'$.rating'),json_extract(d.public_fields,'$.redirectPage'),json_extract(d.public_fields,'$.groupId'),json_extract(d.public_fields,'$.demoUrl'),d.product FROM products p LEFT JOIN catalog_details d ON d.product=p.id LEFT JOIN categories c ON c.id=d.category_id ORDER BY p.name LIMIT 500"}]);
 const rows=result[0]?.response?.result?.rows;
 if(!Array.isArray(rows))throw Error("invalid");
 return reply({ok:true,writeEnabled:env.MP_ADMIN_PRODUCT_WRITE_ENABLED==='true',createEnabled:env.MP_ADMIN_PRODUCT_CREATE_ENABLED==='true',metadataCoverage:Object.fromEntries(["sold","poinReward","oldPrice","discount","order","productType","guideUrl","groupName","rating","redirectPage","groupId","demoUrl"].map((key,i)=>[key,rows.filter(r=>r[12+i]?.value!=null).length])),products:rows.map(r=>({...Object.fromEntries(["id","name","category","description","image","kind","price","stock","active","parent","duration","terms","sold","poinReward","oldPrice","discount","order","productType","guideUrl","groupName","rating","redirectPage","groupId","demoUrl"].map((k,i)=>[k,k==="image"?(r[4]?.value!=null?"/api/recovery-image-admin?id="+encodeURIComponent(r[0].value):null):r[i]?.value??null])),metadataEditable:env.MP_ADMIN_METADATA_WRITE_ENABLED==="true"&&r[24]?.value!=null}))});
 }catch{return reply({ok:false,code:"PRODUCT_OPERATION_FAILED"},503);}
}
