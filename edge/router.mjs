import {redirects,policies} from './legacy.mjs'
import {catalog} from './catalog.mjs'
import {session} from './session.mjs'
const types={webp:'image/webp',jpg:'image/jpeg',png:'image/png',avif:'image/avif'}
const fail=status=>Response.json({ok:false},{status,headers:{'Cache-Control':'private, no-store'}})

async function dispatch(req,env,{verify,client,cache,waitUntil}){
  const url=new URL(req.url)
  if(url.origin!=='https://www.mujaprime.biz.id'||env.MP_SCOPE!=='production')return fail(503)
  try{
    if(url.pathname==='/api/edge-health') {
      if(req.method!=='GET'&&req.method!=='HEAD')return fail(405)
      const checks={
        scope:env.MP_SCOPE==='production',
        catalogEnabled:env.CATALOG_READY==='yes',
        tursoUrl:env.TURSO_URL==='https://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',
        tursoReadToken:typeof env.TURSO_READ_TOKEN==='string'&&env.TURSO_READ_TOKEN.length>0,
        memberDatabase:!!env.MEMBER_DB,
        publicMedia:!!env.PUBLIC_MEDIA,
        staticAssets:!!env.ASSETS
      }
      return Response.json({ok:Object.values(checks).every(Boolean),checks},{headers:{'Cache-Control':'private, no-store'}})
    }
    if(url.pathname==='/api/mp-session')return session(req,env,verify)
    if(url.pathname==='/api/db'){
      if(req.method!=='POST')return fail(405)
      if(env.CATALOG_READY!=='yes')return fail(503)
      if(!/^application\/json(;|$)/i.test(req.headers.get('content-type')||''))return fail(415)
      const length=Number(req.headers.get('content-length'))
      if(!Number.isSafeInteger(length)||length<1||length>8192)return fail(413)
      const p=await req.json()
      if(!['getDoc','query'].includes(p?.action))return fail(503)
      return Response.json(await catalog(client(),p),{headers:{'Cache-Control':'private, no-store'}})
    }
    if(!['HEAD','GET'].includes(req.method))return fail(405)
    if(redirects.has(url.pathname)){
      url.pathname=redirects.get(url.pathname)
      return Response.redirect(url.href,308)
    }
    if(url.pathname.startsWith('/media/')){
      const m=/^\/media\/products\/([a-f0-9]{64}\.(webp|png|jpg|avif))$/.exec(url.pathname)
      if(!m||url.search)return fail(404)
      // Never forward request cookies, credentials or range headers to the cache.
      const key=new Request(url.href)
      if(cache){
        try{
          const hit=await cache.match(key)
          if(hit?.status===200&&!hit.headers.has('Set-Cookie')&&
             hit.headers.get('Content-Type')===types[m[2]]&&
             hit.headers.get('Cache-Control')==='public, max-age=86400, immutable'){
            return req.method==='HEAD'?new Response(null,{headers:hit.headers}):hit
          }
        }catch{ /* Cache availability must not block R2 reads. */ }
      }
      const file=await env.PUBLIC_MEDIA.get('products/'+m[1])
      if(!file||file.httpMetadata?.contentType!==types[m[2]])return fail(404)
      const image=new Response(req.method==='HEAD'?null:file.body,{headers:{
        'Content-Type':types[m[2]],'X-Content-Type-Options':'nosniff',
        'Cache-Control':'public, max-age=86400, immutable','ETag':file.httpEtag}})
      if(req.method==='GET'&&cache&&waitUntil){
        const copy=image.clone()
        waitUntil(Promise.resolve().then(()=>cache.put(key,copy)).catch(()=>{}))
      }
      return image
    }
    if(/^\/api(?:\/|$)/i.test(url.pathname))return fail(503)
    // ASSETS must contain only the reviewed public export, never the repository.
    if(/^\/(api|operations|lab|demo|tests|edge|\.[^/]*)(\/|$)/i.test(url.pathname)||/\.(sql|md|map|sqlite|mpb|key)$/i.test(url.pathname))return fail(404)
    const res=await env.ASSETS.fetch(req)
    const headers=new Headers(res.headers)
    for(const [key,value] of policies.get(url.pathname)??[])headers.set(key,value)
    return new Response(res.body,{status:res.status,headers})
  }catch{return fail(503)}
}

export async function route(req,env,deps){
  try{
    const response=await dispatch(req,env,deps)
    const headers=new Headers(response.headers)
    headers.set('X-Content-Type-Options','nosniff')
    headers.set('Referrer-Policy','strict-origin-when-cross-origin')
    if(new URL(req.url).pathname.startsWith('/api/'))headers.set('Cache-Control','private, no-store')
    return new Response(response.body,{status:response.status,headers})
  }catch{return fail(503)}
}
