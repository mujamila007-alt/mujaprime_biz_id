import {verifyCustomerIdentity} from "../_customer-identity.js";
import {tursoExecute} from "../_turso.js";
// Remains blocked by recovery middleware until schema and abuse controls are verified.
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json({...body,checkoutEnabled:false,customerAccessEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="POST")return reply({ok:false,code:"METHOD_NOT_ALLOWED"},405);
 if(env.MP_CUSTOMER_ENROLLMENT_ENABLED!=="true")return reply({ok:false,code:"REGISTRATION_DISABLED"},503);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return reply({ok:false,code:"ORIGIN_DENIED"},403);
 const identity=await verifyCustomerIdentity({request:new Request(request.url,{headers:{Authorization:request.headers.get("Authorization")||""}}),env});
 if(identity instanceof Response)return identity;
 const email=identity.email?.trim().toLowerCase();
 if(!email||email.length>254)return reply({ok:false,code:"VERIFIED_EMAIL_REQUIRED"},403);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash)return reply({ok:false,code:"DATABASE_UNVERIFIED"},503);
 // No client-supplied UID, email, balance, points or legacy ID accepted.
 await tursoExecute(env,[{sql:"INSERT INTO customer_enrollments(uid,email,name) VALUES(?,?,?)",args:[identity.uid,email,"Pelanggan baru"]}]);
 return reply({ok:true,code:"ENROLLMENT_PENDING_REVIEW"},201);
 }catch{return reply({ok:false,code:"ENROLLMENT_REVIEW_REQUIRED"},409);}
}
