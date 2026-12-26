import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
import {createBatch} from "../_admin-product-create.js";
export async function onRequest({request,env}){
 const reply=(body,status)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 const origin=new URL(request.url).origin;
 if(request.method!=="POST")return reply({ok:false},405);
 if(!["https://www.mujaprime.biz.id","https://mujaprime-biz-id.pages.dev"].includes(origin)||request.headers.get("Origin")!==origin||request.headers.get("X-MP-Admin-Edit")!=="1")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 if(env.MP_ADMIN_PRODUCT_CREATE_ENABLED!=="true")return reply({ok:false,code:"METADATA_WRITE_DISABLED"},503);
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type")||""))return reply({ok:false},415);
 let batch,id,v,fingerprint;try{
 const reader=request.body.getReader(),chunks=[];let n=0;
 while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>1700000){await reader.cancel();return reply({ok:false},413);}chunks.push(value);}
 const bytes=new Uint8Array(n);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 v=JSON.parse(new TextDecoder().decode(bytes));const key=request.headers.get("X-MP-Create-Key");if(!key||!/^[a-f0-9]{32}$/.test(key))throw Error("key");id="mp_"+key;
 fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,"0")).join("");
 batch=createBatch(id,v,fingerprint);
 }catch{return reply({ok:false,code:"CREATE_INPUT_INVALID"},400);}
 let u;try{u=new URL(env.TURSO_DATABASE_URL);if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname)||!env.TURSO_AUTH_TOKEN)throw Error("config");}catch{return reply({ok:false,code:"CREATE_DB_CONFIG_INVALID"},503);}
 const verify=async()=>{try{const rows=await tursoExecute(env,[{sql:"SELECT p.name,p.price,p.stock,p.active,p.parent,json_extract(d.public_fields,'$.createFingerprint') FROM products p JOIN catalog_details d ON d.product=p.id WHERE p.id=?",args:[id]}]);const row=rows[0]?.response?.result?.rows?.[0];return !!row&&row[0]?.value===v.name.trim()&&Number(row[1]?.value)===v.price&&Number(row[2]?.value)===v.stock&&Number(row[3]?.value)===0&&(row[4]?.value||null)===(v.parent??null)&&row[5]?.value===fingerprint;}catch{return false;}};
 const confirmed=()=>reply({ok:true,id,readbackVerified:true,checkoutEnabled:false},200);
 if(await verify())return confirmed();
 try{
 const res=await fetch("https://"+u.hostname+"/v2/pipeline",{method:"POST",redirect:"manual",headers:{Authorization:"Bearer "+env.TURSO_AUTH_TOKEN,"Content-Type":"application/json"},body:JSON.stringify({baton:null,requests:[{type:"batch",batch:{steps:batch.steps}},{type:"close"}]}),signal:AbortSignal.timeout(20000)});
 if(!res.ok&&await verify())return confirmed();
 if(!res.ok)return reply({ok:false,code:"CREATE_TURSO_HTTP_"+res.status,id},503);
 const data=await res.json(),r=data.results?.[0];
 const result=r?.response?.result;
 if(r?.type!=="ok"||!result?.step_results?.[batch.commit]||result.step_errors?.some(Boolean)||data.results?.[1]?.type!=="ok"){if(await verify())return confirmed();const step=result?.step_errors?.findIndex(Boolean);return reply({ok:false,code:"CREATE_BATCH_UNCONFIRMED",id,step:Number.isInteger(step)?step:-1},503);}
 if(await verify())return confirmed();return reply({ok:false,id,code:"CREATE_READBACK_UNCONFIRMED"},503);
 }catch{if(await verify())return confirmed();return reply({ok:false,code:"CREATE_WRITE_UNCONFIRMED",id},503);}
}
