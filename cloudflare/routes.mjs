
 return new Map([['/api/health',health.handler],['/api/db',dbApi.handler],['/api/ai',ai.handler],['/api/auth/login',login.handler],['/api/auth/logout',logout.handler],['/api/auth/session',session.handler]]);
}
async function api(request,env,ctx){
 const u=new URL(request.url), path=u.pathname;
 const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
 const fail=(status=503)=>Response.json({error:'Layanan sementara tidak tersedia',code:'MAINTENANCE'},{status,headers});
 try{
  if(request.method==='POST'&&request.headers.get('Origin')!==u.origin)return fail(403);
  if(!['GET','POST'].includes(request.method))return fail(405);
  if(Number(request.headers.get('content-length'))>4500000)return fail(413);
  const body=request.method==='POST'?await request.json():{};
  const catalog=path==='/api/db'&&request.method==='GET'&&['home','summary'].includes(u.searchParams.get('catalog'));
  if(path!=='/api/health'&&!env.FIREBASE_SERVICE_ACCOUNT_JSON)return fail();
  if(path!=='/api/health'&&!catalog&&!(env.MP_ENABLE_WRITES==='yes'&&env.AUTH_SECRET?.length>=32&&env.ADMIN_PASSWORD&&env.DB&&env.IMAGES&&u.hostname==='www.mujaprime.biz.id'))return fail();
  const handler=services(env,ctx).get(path);
  if(!handler)return fail(404);
  const req={method:request.method,headers:{...Object.fromEntries(request.headers),host:u.host},body,query:Object.fromEntries(u.searchParams)};
  const res={code:200,setHeader(k,v){headers.set(k,v)},status(c){this.code=c;return this},json(o){
   if(this.code>=500&&path!=='/api/health')return fail();
   if(!catalog)headers.set('Cache-Control','private, no-store');
   return Response.json(o,{status:this.code,headers})
  }};
  return await handler(req,res)||fail();
 }catch{return fail()}
}
