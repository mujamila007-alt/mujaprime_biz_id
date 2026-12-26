import {tursoExecute} from "../_turso.js";
import {readAdminToken} from "../_admin-auth.js";
// Existing products only. No customer or transaction mutations.
export function validateEdit(v){
 if(!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).sort().join(",")!=="id,name,price,stock")throw Error("fields");
 if(typeof v.id!=="string"||!/^[A-Za-z0-9_-]{1,220}$/.test(v.id))throw Error("id");
 if(typeof v.name!=="string"||!v.name.trim()||v.name.length>200||/[\u0000-\u001f<>]/.test(v.name))throw Error("name");
 for(const k of ["price","stock"])if(!Number.isSafeInteger(v[k])||v[k]<0||v[k]>1000000000)throw Error(k);
 return {id:v.id,name:v.name.trim(),price:v.price,stock:v.stock};
}
export async function onRequest({request,env}){
 const reply=(body,status)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="POST")return reply({ok:false},405);
 const origin=new URL(request.url).origin;
 if(!["https://www.mujaprime.biz.id","https://mujaprime-biz-id.pages.dev"].includes(origin)||request.headers.get("Origin")!==origin||request.headers.get("X-MP-Admin-Edit")!=="1")return reply({ok:false,code:"ADMIN_ORIGIN_REJECTED"},403);
 if(!await readAdminToken(request,env))return reply({ok:false,code:"ADMIN_SESSION_REQUIRED"},401);
 if(env.MP_ADMIN_PRODUCT_WRITE_ENABLED!=="true")return reply({ok:false,code:"ADMIN_WRITE_DISABLED"},503);
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type")||""))return reply({ok:false},415);
 let v;try{const reader=request.body.getReader();let n=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>8192){await reader.cancel();return reply({ok:false},413);}chunks.push(value);}const bytes=new Uint8Array(n);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}v=validateEdit(JSON.parse(new TextDecoder().decode(bytes)));}catch{return reply({ok:false,code:"ADMIN_INPUT_INVALID"},400);}
 let phase="DB_CONFIG";
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname)||!env.TURSO_AUTH_TOKEN)throw Error("ADMIN_DB_CONFIG_INVALID");
 phase="TURSO_SHARED_TRANSPORT";
 const results=await tursoExecute(env,[{sql:"UPDATE products SET name=?,price=?,stock=? WHERE id=? RETURNING id",args:[v.name,v.price,v.stock,v.id]}]);
 const r=results[0];if(r?.type!=="ok")return reply({ok:false,code:"TURSO_EXECUTE_FAILED"},503);if(results[1]?.type!=="ok")return reply({ok:false,code:"TURSO_CLOSE_UNCONFIRMED"},503);
 phase="TURSO_RESULT";const rows=r.response?.result?.rows;if(!Array.isArray(rows))throw Error("result");if(rows.length===0)return reply({ok:false,code:"PRODUCT_NOT_FOUND"},404);if(rows.length!==1||rows[0][0].value!==v.id)throw Error("result");
 phase="TURSO_READBACK";
 const check=await tursoExecute(env,[{sql:"SELECT name,price,stock FROM products WHERE id=?",args:[v.id]}]);
 const saved=check[0]?.response?.result?.rows?.[0];
 if(!saved||saved[0]?.value!==v.name||String(saved[1]?.value)!==String(v.price)||String(saved[2]?.value)!==String(v.stock))return reply({ok:false,code:"ADMIN_READBACK_MISMATCH"},503);
 return reply({ok:true,id:v.id,readbackVerified:true,checkoutEnabled:false},200);
 }catch(e){return reply({ok:false,code:e.message==="ADMIN_DB_CONFIG_INVALID"?e.message:phase+(e.name==="TimeoutError"?"_TIMEOUT":e.name==="AbortError"?"_ABORTED":e.name==="TypeError"?"_TYPE_ERROR":"_UNCONFIRMED")},503);}
}
