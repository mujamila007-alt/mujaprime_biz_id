import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 if(request.method==="POST"&&request.headers.get("Origin")!==new URL(request.url).origin)return reply({ok:false},403);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))throw Error("destination");
 if(request.method==="GET"){
 const result=await tursoExecute(env,[{sql:"SELECT p.id,p.name,coalesce(c.name,p.category),p.description,p.image,p.kind,p.price,p.stock,p.active,p.parent,p.duration,p.terms,d.sold,d.reward,d.old_price,d.discount,d.position,json_extract(d.public_fields,'$.productType'),json_extract(d.public_fields,'$.guideUrl'),json_extract(d.public_fields,'$.groupName'),json_extract(d.public_fields,'$.rating'),json_extract(d.public_fields,'$.redirectPage') FROM products p LEFT JOIN catalog_details d ON d.product=p.id LEFT JOIN categories c ON c.id=d.category_id ORDER BY p.name LIMIT 500"}]);
 const rows=result[0]?.response?.result?.rows;
 if(!Array.isArray(rows))throw Error("invalid");
 return reply({ok:true,products:rows.map(r=>Object.fromEntries(["id","name","category","description","image","kind","price","stock","active","parent","duration","terms","sold","poinReward","oldPrice","discount","order","productType","guideUrl","groupName","rating","redirectPage"].map((k,i)=>[k,r[i]?.value??null])))});
 }
 const raw=await request.text();if(raw.length>16000)return reply({ok:false},413);
 const b=JSON.parse(raw);
 const str=(v,n)=>typeof v==="string"&&v.length<=n?v.trim():null;
 const id=str(b.id,220),name=str(b.name,200),category=str(b.category,200),description=str(b.description,4000),image=str(b.image,2000),kind=str(b.kind,100);
 if(!id||!name||!kind||[category,description,image].includes(null)||!Number.isSafeInteger(b.price)||b.price<0||!Number.isSafeInteger(b.stock)||b.stock<0||typeof b.active!=="boolean")return reply({ok:false,code:"INVALID_PRODUCT"},400);
 if(image){const url=new URL(image);if(url.protocol!=="https:"||url.username||url.password)return reply({ok:false,code:"INVALID_IMAGE"},400);}
 const args=[name,category,description,image,kind,String(b.price),String(b.stock),b.active?"1":"0",id];
 const sql=b.action==="create"?"INSERT INTO products(name,category,description,image,kind,price,stock,active,id) VALUES(?,?,?,?,?,CAST(? AS INTEGER),CAST(? AS INTEGER),CAST(? AS INTEGER),?)":b.action==="edit"?"UPDATE products SET name=?,category=?,description=?,image=?,kind=?,price=CAST(? AS INTEGER),stock=CAST(? AS INTEGER),active=CAST(? AS INTEGER) WHERE id=?":null;
 if(!sql)return reply({ok:false},400);
 const result=await tursoExecute(env,[{sql,args}]);
 if(Number(result[0]?.response?.result?.affected_row_count)!==1)return reply({ok:false,code:"NOT_SAVED"},409);
 return reply({ok:true,id});
 }catch{return reply({ok:false,code:"PRODUCT_OPERATION_FAILED"},503);}
}
