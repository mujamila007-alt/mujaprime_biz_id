import {readAdminToken} from "../_admin-auth.js";
import * as nodeCrypto from "node:crypto";
import {Buffer} from "node:buffer";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json({...body,customerAccessEnabled:false,checkoutEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="POST")return reply({ok:false},405);
 const origin=new URL(request.url).origin;
 if(!["https://mujaprime-biz-id.pages.dev","https://www.mujaprime.biz.id"].includes(origin)||request.headers.get("Origin")!==origin||request.headers.get("X-Muja-Diagnostic")!=="1")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 const start=Date.now();
 let reason="UNAVAILABLE";
 try{
 if(typeof nodeCrypto.scrypt!=="function")reason="API_MISSING";
 else{
 const salt=Buffer.alloc(16,7),expected=Buffer.from("MP1zgG4Tz5UPn7mqh9kKDVfXQkw3kkQERjFOQrg1AgWDGDisSbaWnLrQgXn3L-ikgLMojfp_uIzgPO1gdim0wg","base64url");
 const actual=await new Promise((resolve,reject)=>nodeCrypto.scrypt("synthetic-runtime-only",salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024},(err,key)=>err?reject(err):resolve(key)));
 reason=nodeCrypto.timingSafeEqual(actual,expected)?"MATCH":"VECTOR_MISMATCH";
 }
 }catch(e){
 const code=e?.code;
 reason=["ERR_NOT_IMPLEMENTED","ERR_METHOD_NOT_IMPLEMENTED"].includes(code)?"API_UNIMPLEMENTED":code==="ERR_CRYPTO_INVALID_SCRYPT_PARAMS"?"PARAMETERS_REJECTED":code==="ERR_CRYPTO_SCRYPT_NOT_SUPPORTED"?"API_UNSUPPORTED":"RUNTIME_ERROR";
 }
 const ok=reason==="MATCH";
 return reply({ok,reason,elapsedMs:Date.now()-start,synthetic:true,diagnosticVersion:2},ok?200:503);
}
