import {onRequest} from '../functions/api/db.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';

// Preview-only, fixed synthetic checks. No caller-supplied query, cookies or data returned.
export default {async fetch(request,bindings){
 const url=new URL(request.url);
 const host='lab-db-20261223.mujaprime-biz-id.pages.dev';
 const headers={'Cache-Control':'private, no-store'};
 if(url.hostname!==host||request.method!=='GET'||url.pathname!=='/verify-db')
   return new Response(null,{status:404,headers});
 const env={MP_DB_TEST_HOST:host,MP_TEST_TURSO_URL:'libsql://mujaprime-api-lab-20261223-mujamila.aws-ap-southeast-1.turso.io',
   MP_TEST_TURSO_TOKEN:bindings.MP_TEST_TURSO_TOKEN,MP_TEST_AUTH_SECRET:crypto.randomUUID()+crypto.randomUUID()};
 const cookie=adminCookie(await createAdminToken({AUTH_SECRET:env.MP_TEST_AUTH_SECRET},'lab@example.invalid')).split(';')[0];
 const call=async(q,auth=true,origin=url.origin)=>{
   const r=await onRequest({env,request:new Request(url.origin+'/api/db',{method:'POST',headers:{origin,cookie:auth?cookie:'','Content-Type':'application/json'},body:JSON.stringify(q)})});
   return {status:r.status,...await r.json()};
 };
 const q={collection:'products',action:'query'};
 const get={...q,action:'getDoc',id:'a',excludeFields:['note']};
 const checks={};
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
