import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||!((hostname)=>hostname === "mujaprime-production-mujamila.aws-ap-southeast-1.turso.io")(u.hostname)||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))throw Error("destination");
 const stock=env.MP_V3==="true" ? "max(0,p.stock-(SELECT count(*) FROM v3_orders o WHERE o.product=p.id AND (o.state IN ('paid','review') OR (o.state='waiting' AND o.expires>unixepoch()*1000))))" : "p.stock";
 const result=await tursoExecute(env,[{sql:"SELECT p.id,p.name,coalesce(c.name,p.category),p.description,p.kind,p.price,"+stock+",p.parent,p.duration,p.terms,d.sold,d.reward,d.old_price,d.discount,json_extract(d.public_fields,'$.order'),json_extract(d.public_fields,'$.productType'),json_extract(d.public_fields,'$.guideUrl'),json_extract(d.public_fields,'$.groupName'),json_extract(d.public_fields,'$.rating'),json_extract(d.public_fields,'$.groupId'),json_extract(d.public_fields,'$.demoUrl') FROM products p LEFT JOIN catalog_details d ON d.product=p.id LEFT JOIN categories c ON c.id=d.category_id WHERE p.active=1 ORDER BY d.position,p.name,p.id LIMIT 500"}]);
 const rows=result[0]?.response?.result?.rows;
 if(!Array.isArray(rows))throw Error("invalid");
 const safeUrl=v=>{
 if(typeof v!=='string'||v.length>2048||/[\s\u0000-\u001f\u007f\\<>"']/u.test(v))return null;
 if(/^\/(?![\/\\])[A-Za-z0-9_\/-]+$/.test(v))return v;
 try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')?u.href:null;}catch{return null;}
 };
 const products=rows.map(r=>({id:r[0].value,name:r[1].value,category:r[2].value??null,description:r[3].value??null,kind:r[4].value,price:Number(r[5].value),stock:Number(r[6].value),parent:r[7].value??null,duration:r[8].value??null,terms:r[9].value??null,sold:r[10].type==='null'?null:Number(r[10].value),poinReward:r[11].type==='null'?null:Number(r[11].value),oldPrice:r[12].type==='null'?null:Number(r[12].value),discount:r[13].type==='null'?null:Number(r[13].value),order:r[14].type==='null'?null:Number(r[14].value),productType:['direct','collection','collection2'].includes(r[15]?.value)?r[15].value: ['direct','collection','collection2'].includes(r[4].value)?r[4].value:null,guideUrl:typeof r[16]?.value==='string'&&/^\/(?![\/\\])[A-Za-z0-9_\/-]+$/.test(r[16].value)?r[16].value:null,groupName:r[17]?.value??null,rating:r[18]?.value!=null&&Number.isFinite(Number(r[18].value))&&Number(r[18].value)>=0&&Number(r[18].value)<=5?Number(r[18].value):null,groupId:r[19]?.value??null,demoUrl:safeUrl(r[20]?.value)}));
 if(env.MP_V3==="true"){
  const ids=new Set(products.map(p=>p.id));
  const groups=new Set(products.map(p=>p.parent).filter(Boolean));
  for(const product of products){
   if(groups.has(product.id))continue;
   const unavailable=(product.parent!==null&&!ids.has(product.parent)) ||
     ['collection','collection2'].includes(product.productType??product.kind) ||
     !Number.isSafeInteger(product.price)||product.price<1||product.price>1e9;
   if(unavailable){product.stock=0;product.unavailable=true}
  }
 }
 if(!products.length)return reply({ok:false,code:"CATALOG_NOT_RECOVERED",checkoutEnabled:false},503);
 return reply({ok:true,products,checkoutEnabled:false,authoritative:false,mode:"temporary_recovery"});
 }catch{return reply({ok:false,code:"CATALOG_UNAVAILABLE",checkoutEnabled:false},503);}
}
