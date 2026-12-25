import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const fail=()=>new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
 if(request.method!=="GET")return new Response(null,{status:405});
 try{
 if(!["https://www.mujaprime.biz.id","https://mujaprime-biz-id.pages.dev"].includes(new URL(request.url).origin)||!await readAdminToken(request,env))return fail();
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))return fail();
 const id=new URL(request.url).searchParams.get("id");
 if(!id||!/^[A-Za-z0-9_-]{1,220}$/.test(id))return fail();
 const r=await tursoExecute(env,[{sql:"SELECT d.public_image,p.image FROM products p LEFT JOIN catalog_details d ON d.product=p.id WHERE p.id=?",args:[id]}]);
 const row=r[0]?.response?.result?.rows?.[0];
 if(!row)return fail();
 const valid=v=>typeof v==='string'&&/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v)&&v.length<=1600000;
 let image=[row[0]?.value,row[1]?.value].find(valid);
 if(typeof image!=="string"||!/^data:image\/(png|jpeg|webp|gif);base64,/.test(image)||image.length>1600000)image=null;
 if(typeof image!=="string"||image.length>1600000)return fail();
 const m=/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(image);
 if(!m)return fail();
 const bytes=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));
 return new Response(bytes,{headers:{"Content-Type":m[1],"X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store","Content-Security-Policy":"default-src 'none'"}});
 }catch{return fail();}
}
