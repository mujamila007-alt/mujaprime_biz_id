// Recovery mode: deny all API mutations except explicitly reviewed auth and AI routes.
const allowedPost=new Set(["/api/auth/login","/api/auth/logout","/api/ai"]);
export async function onRequest(context){
 const {request}=context;
 const path=new URL(request.url).pathname.replace(/\/+$/,"");
 if(context.env?.MP_V3==="true"){
  if(["/api/v3","/api/ai","/api/auth/login","/api/auth/logout","/api/recovery-catalog","/api/recovery-image"].includes(path))return context.next();
  return Response.json({error:"Endpoint nonaktif"},{status:410,headers:{"Cache-Control":"no-store"}});
 }
 if(path==="/api/shop"&&context.env?.SHOP_ENABLED==="true"&&request.method==="POST"&&new URL(request.url).origin==="https://www.mujaprime.biz.id"&&request.headers.get("Origin")==="https://www.mujaprime.biz.id")return context.next();
 if(request.method==="POST"&&path==="/api/customer-login"&&context.env?.LEGACY_RECOVERY_ENABLED==="true"&&context.env?.LEGACY_PILOT_ENABLED==="true"&&new URL(request.url).origin==="https://www.mujaprime.biz.id"&&request.headers.get("Origin")===new URL(request.url).origin)return context.next();
 if(request.method==="POST"&&path==="/api/recovery-reset"&&context.env?.LEGACY_PASSWORD_RESET_ENABLED==="true"&&new URL(request.url).origin==="https://www.mujaprime.biz.id"&&request.headers.get("Origin")===new URL(request.url).origin)return context.next();
 if(request.method==="POST"&&path==="/api/recovery-scrypt-runtime"&&["https://mujaprime-biz-id.pages.dev","https://www.mujaprime.biz.id"].includes(new URL(request.url).origin)&&request.headers.get("Origin")===new URL(request.url).origin&&request.headers.get("X-Muja-Diagnostic")==="1")return context.next(); // Handler independently requires admin session; no database writes.
 if(request.method==="POST"&&path==="/api/reviewer-enrollment"&&context.env.OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED==="true"&&new URL(request.url).origin==="https://www.mujaprime.biz.id"&&request.headers.get("Origin")==="https://www.mujaprime.biz.id"&&request.headers.get("X-Muja-Diagnostic")==="1")return context.next();
 if(["GET","HEAD","OPTIONS"].includes(request.method)||request.method==="POST"&&(allowedPost.has(path)||(path==="/api/recovery-product-create"&&context.env.MP_ADMIN_PRODUCT_CREATE_ENABLED==="true")||(path==="/api/recovery-product-metadata"&&context.env.MP_ADMIN_METADATA_WRITE_ENABLED==="true")||(path==="/api/recovery-product-save"&&context.env.MP_ADMIN_PRODUCT_WRITE_ENABLED==="true")))return context.next();
 return Response.json({ok:false,code:"RECOVERY_WRITE_HOLD",error:"Operasi perubahan data ditahan selama pemulihan.",checkoutEnabled:false},{status:503,headers:{"Cache-Control":"no-store","Retry-After":"3600"}});
}
