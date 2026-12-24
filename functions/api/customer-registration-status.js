import {verifyCustomerIdentity} from "../_customer-identity.js";
import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json({...body,checkoutEnabled:false,customerAccessEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 const identity=await verifyCustomerIdentity({request,env});
 if(identity instanceof Response)return identity;
 if(!identity.email)return reply({ok:false,code:"VERIFIED_EMAIL_REQUIRED"},403);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash)return reply({ok:false,code:"DATABASE_UNVERIFIED"},503);
 const result=await tursoExecute(env,[{sql:"SELECT EXISTS(SELECT 1 FROM users WHERE lower(trim(email))=lower(trim(?))) AS existing, EXISTS(SELECT 1 FROM identities WHERE provider=? AND subject=?) AS linked",args:[identity.email,"firebase",identity.uid]}]);
 const row=result[0]?.response?.result?.rows?.[0];
 if(!row||row.length!==2||row.some(c=>c.type!=="integer"||!["0","1"].includes(String(c.value))))throw Error("invalid result");
 return reply({ok:true,code:String(row[0].value)==="1"||String(row[1].value)==="1"?"ACCOUNT_REVIEW_REQUIRED":"NEW_ACCOUNT_REVIEW_REQUIRED",registrationEnabled:false});
 }catch{return reply({ok:false,code:"REGISTRATION_CHECK_UNAVAILABLE"},503);}
}
