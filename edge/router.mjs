import {catalog} from './catalog.mjs'
import {session} from './session.mjs'
const types={webp:'image/webp',jpg:'image/jpeg',png:'image/png',avif:'image/avif'}
const fail=status=>Response.json({ok:false},{status,headers:{'Cache-Control':'private, no-store'}})

export async function route(req,env,{verify,client}){
  const url=new URL(req.url)
  if(url.origin!=='https://www.mujaprime.biz.id'||env.MP_SCOPE!=='production')return fail(503)
  try{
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
    if(url.pathname.startsWith('/media/')){
      const m=/^\/media\/products\/([a-f0-9]{64}\.(webp|png|jpg|avif))$/.exec(url.pathname)
      if(!m||url.search)return fail(404)
      const file=await env.PUBLIC_MEDIA.get('products/'+m[1])
      if(!file||file.httpMetadata?.contentType!==types[m[2]])return fail(404)
      return new Response(req.method==='HEAD'?null:file.body,{headers:{
        'Content-Type':types[m[2]],'X-Content-Type-Options':'nosniff',
        'Cache-Control':'public, max-age=86400, immutable','ETag':file.httpEtag}})
    }
    if(/^\/api(?:\/|$)/i.test(url.pathname))return fail(503)
    // ASSETS must contain only the reviewed public export, never the repository.
    return env.ASSETS.fetch(req)
  }catch{return fail(503)}
}
