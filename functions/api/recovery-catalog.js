import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||!((hostname)=>hostname === "mujaprime-production-mujamila.aws-ap-southeast-1.turso.io")(u.hostname)||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))throw Error("destination");
 const result=await tursoExecute(env,[{sql:"SELECT id,name,category,description,kind,price,stock,parent,duration,terms FROM products WHERE active=1 ORDER BY name,id LIMIT 500"}]);
 const rows=result[0]?.response?.result?.rows;
 if(!Array.isArray(rows))throw Error("invalid");
 const products=rows.map(r=>({id:r[0].value,name:r[1].value,category:r[2].value??null,description:r[3].value??null,kind:r[4].value,price:Number(r[5].value),stock:Number(r[6].value),parent:r[7].value??null,duration:r[8].value??null,terms:r[9].value??null}));
 if(!products.length)return reply({ok:false,code:"CATALOG_NOT_RECOVERED",checkoutEnabled:false},503);
 return reply({ok:true,products,checkoutEnabled:false,authoritative:false,mode:"temporary_recovery"});
 }catch{return reply({ok:false,code:"CATALOG_UNAVAILABLE",checkoutEnabled:false},503);}
}
