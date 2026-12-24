import {tursoExecute} from "../_turso.js";
export async function onRequest({request,env}){
 const fail=()=>new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
 if(request.method!=="GET")return new Response(null,{status:405});
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))return fail();
 const id=new URL(request.url).searchParams.get("id");
 if(!id||!/^[A-Za-z0-9_-]{1,220}$/.test(id))return fail();
 const r=await tursoExecute(env,[{sql:"SELECT image FROM products WHERE id=? AND active=1",args:[id]}]);
 const image=r[0]?.response?.result?.rows?.[0]?.[0]?.value;
 if(typeof image!=="string"||image.length>1600000)return fail();
 const m=/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(image);
 if(!m)return fail();
 const bytes=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));
 return new Response(bytes,{headers:{"Content-Type":m[1],"X-Content-Type-Options":"nosniff","Cache-Control":"public, max-age=300","Content-Security-Policy":"default-src 'none'"}});
 }catch{return fail();}
}
