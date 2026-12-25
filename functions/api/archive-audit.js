import {readAdminToken} from '../_admin-auth.js';
import {audit} from '../_archive-audit.js';
export async function onRequest({request,env}){
 const reply=(data,status=200)=>Response.json({...data,readOnly:true,checkoutEnabled:false},{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 const url=new URL(request.url);
 if(request.method!=='GET')return reply({ok:false},405);
 if(url.origin!=='https://www.mujaprime.biz.id'||request.headers.get('X-Muja-Diagnostic')!=='1'||request.headers.get('Sec-Fetch-Site')!=='same-origin')return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 try{return reply({ok:true,...await audit(env,url.searchParams.get('kind'))})}
 catch(e){
  const code=/^FIRESTORE_\d{3}$/.test(e.message)?e.message:/^Google OAuth HTTP \d{3}$/.test(e.message)?'OAUTH_'+e.message.slice(-3):e.message==='kind'?'INVALID_GROUP':'AUDIT_UNAVAILABLE';
  return reply({ok:false,code},code==='INVALID_GROUP'?400:503);
 }
}
