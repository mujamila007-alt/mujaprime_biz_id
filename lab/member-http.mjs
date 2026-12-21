// Fetch handler for an isolated sandbox only. No public route until bindings are verified.
import {sessions} from './d1-session.mjs'

const origin='https://mujaprime-turso-preview-mujahiid.vercel.app'
const cookieName='__Host-mp-preview'
const cookie=(value,seconds)=>cookieName+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+seconds

export function memberHandler({db,verifyGoogle,resolveActive,now=()=>Math.floor(Date.now()/1000)}) {
  const store=sessions(db,now)
  return async request=>{
    const url=new URL(request.url)
    const headers=new Headers({'Cache-Control':'private, no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'})
    const reply=(status,body={ok:false})=>new Response(JSON.stringify(body),{status,headers})
    if(url.origin!==origin || url.pathname!=='/api/mp-session' || url.search) return reply(404)
    if(!['GET','POST','DELETE'].includes(request.method)) return reply(405)
    if(request.method!=='GET' && request.headers.get('origin')!==origin) return reply(403)
    if(request.headers.has('sec-fetch-site') && request.headers.get('sec-fetch-site')!=='same-origin') return reply(403)
    const parts=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(cookieName+'='))
    if(parts.length>1) return reply(400)
    const token=parts[0]?.slice(cookieName.length+1)
    const valid=/^[a-f0-9]{64}$/.test(token||'')
    try {
      if(request.method==='DELETE'){
        headers.set('Set-Cookie',cookie('',0))
        if(valid) await store.revoke(token)
        return reply(200,{ok:true})
      }
      if(request.method==='POST'){
        const auth=request.headers.get('authorization')||''
        if(auth.length>8192 || !/^Bearer [^\s]+$/.test(auth)) return reply(401)
        if(valid) await store.revoke(token)
        const session=await store.issue(verifyGoogle,resolveActive,auth.slice(7))
        const ttl=session.expires-now()
        if(ttl<=0) return reply(401)
        headers.set('Set-Cookie',cookie(session.token,ttl))
        return reply(200,{ok:true,expires:session.expires})
      }
      if(!valid) return reply(401)
      const row=await store.lookup(token)
      if(!row || await resolveActive('google',row.google_sub)!==row.user_id) return reply(401)
      return reply(200,{ok:true,expires:row.expires})
    }catch(error){
      if(['Rejected','Unbound'].includes(error.message)) return reply(401)
      return reply(503)
    }
  }
}
