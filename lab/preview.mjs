import {onRequest} from '../functions/api/db.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';

// Only a short-lived, purpose-specific lab proof leaves this worker.
// It cannot authenticate an admin or authorize arbitrary queries.
const proofName='__Host-mp-lab';
const flags='; Path=/; Secure; HttpOnly; SameSite=Strict';
async function proofKey(secret){
 return crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
function message(body){return new TextEncoder().encode('lab-session-v1:'+body)}
async function validProof(req,secret){
 try{
  const value=(req.headers.get("cookie")||"").split(/; */).find(x=>x.startsWith(proofName+"="))?.slice(proofName.length+1);
  const [expires,nonce,sig,...extra]=value.split('.');
  const now=Date.now();
  return !extra.length && Number(expires)>now && Number(expires)<=now+60000 &&
   await crypto.subtle.verify('HMAC',await proofKey(secret),Uint8Array.from(atob(sig),c=>c.charCodeAt(0)),message(expires+'.'+nonce));
 }catch{return false}
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 const host='lab-db-20261223.mujaprime-biz-id.pages.dev';
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 const deny=status=>new Response(null,{status,headers});
 if(url.hostname!==host||request.method!=='GET'||!['/verify-db','/verify-session','/verify-end'].includes(url.pathname))return deny(404);
 if(env.MP_DB_TEST_HOST!==host||env.MP_TEST_TURSO_URL!=='libsql://mujaprime-api-lab-20261223-mujamila.aws-ap-southeast-1.turso.io'||
    !env.MP_TEST_TURSO_TOKEN||!(env.MP_TEST_AUTH_SECRET?.length>=32))return deny(503);
 if(url.pathname==='/verify-session'){
   const body=(Date.now()+60000)+'.'+crypto.randomUUID();
   const sig=await crypto.subtle.sign('HMAC',await proofKey(env.MP_TEST_AUTH_SECRET),message(body));
   return new Response(null,{status:303,headers:{...headers,Location:url.origin+'/verify-end','Set-Cookie':proofName+'='+body+'.'+btoa(String.fromCharCode(...new Uint8Array(sig)))+flags+'; Max-Age=60'}});
 }
 if(url.pathname==='/verify-end'){
   if(!await validProof(request,env.MP_TEST_AUTH_SECRET))return deny(401);
   headers['Set-Cookie']=proofName+'='+flags+'; Max-Age=0';
 }
 const cookie=adminCookie(await createAdminToken({AUTH_SECRET:env.MP_TEST_AUTH_SECRET},'lab@example.invalid')).split(';')[0];
 const call=async(q,auth=true,origin=url.origin)=>{
   const r=await onRequest({env,request:new Request(url.origin+'/api/db',{method:'POST',headers:{origin,cookie:auth?cookie:'','Content-Type':'application/json'},body:JSON.stringify(q)})});
   return {status:r.status,...await r.json()};
 };
 const q={collection:'products',action:'query'};
 const get={...q,action:'getDoc',id:'a',excludeFields:['note']};
 const checks=url.pathname==='/verify-end'?{crossRequest:true}:{};
 try{
   checks.noSession=(await call(q,false)).status===401;
   checks.origin=(await call(q,true,'https://other.invalid')).status===403;
   checks.writeDenied=(await call({action:'update'})).status===501;
   const a=await call(get);
   checks.document=a.status===200&&a.doc.id==='a'&&a.doc.version===1&&a.doc.exists&&a.doc.data.price===2&&a.doc.data.live===true&&!('note' in a.doc.data);
   checks.missing=(await call({...get,id:'missing'})).doc?.exists===false;
   const list=await call({...q,orderBy:{field:'price',direction:'desc'},limit:2});
   checks.sort=list.docs?.map(x=>x.id).join(',')==='c,b';
   const multi=await call({action:'multiQuery',queries:[true,1,false,null].map(value=>({...q,filters:[{field:value===null?'note':'live',op:'==',value}]})).concat([q,{collection:'orders'}])});
   checks.typed=multi.results?.map(r=>r.docs.map(x=>x.id).join('')).join('/')==='a/b/c/a/abcd/';
 }catch{checks.completed=false}
 const ok=Object.values(checks).every(Boolean);
 return Response.json({ok,checks},{status:ok?200:503,headers});
}};
