import {readAdminToken} from "../_admin-auth.js";
import {createBatch} from "../_admin-product-create.js";
export async function onRequest({request,env}){
 const reply=(body,status)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 const origin="https://mujaprime-biz-id.pages.dev";
 if(request.method!=="POST")return reply({ok:false},405);
 if(new URL(request.url).origin!==origin||request.headers.get("Origin")!==origin||request.headers.get("X-MP-Admin-Edit")!=="1")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 if(env.MP_ADMIN_PRODUCT_CREATE_ENABLED!=="true")return reply({ok:false,code:"METADATA_WRITE_DISABLED"},503);
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type")||""))return reply({ok:false},415);
 let batch,id;try{
 const reader=request.body.getReader(),chunks=[];let n=0;
 while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>1700000){await reader.cancel();return reply({ok:false},413);}chunks.push(value);}
 const bytes=new Uint8Array(n);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 const v=JSON.parse(new TextDecoder().decode(bytes));id="mp_"+crypto.randomUUID().replaceAll("-","");
 batch=createBatch(id,v);
 }catch{return reply({ok:false,code:"CREATE_INPUT_INVALID"},400);}
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname)||!env.TURSO_AUTH_TOKEN)throw Error("config");
 const res=await fetch("https://"+u.hostname+"/v2/pipeline",{method:"POST",redirect:"manual",headers:{Authorization:"Bearer "+env.TURSO_AUTH_TOKEN,"Content-Type":"application/json"},body:JSON.stringify({baton:null,requests:[{type:"batch",batch:{steps:batch.steps}},{type:"close"}]}),signal:AbortSignal.timeout(20000)});
 if(!res.ok)return reply({ok:false,code:"CREATE_TURSO_HTTP_"+res.status,id},503);
 const data=await res.json(),r=data.results?.[0];
 const result=r?.response?.result;
 if(r?.type!=="ok"||!result?.step_results?.[batch.commit]||result.step_errors?.some(Boolean)||data.results?.[1]?.type!=="ok"){const step=result?.step_errors?.findIndex(Boolean);return reply({ok:false,code:"CREATE_BATCH_UNCONFIRMED",id,step:Number.isInteger(step)?step:-1},503);}
 return reply({ok:true,id,checkoutEnabled:false},200);
 }catch{return reply({ok:false,code:"CREATE_WRITE_UNCONFIRMED",id},503);}
}
