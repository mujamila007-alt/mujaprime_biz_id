// This handler is local only. Never trust roles provided by the client.
import {member,report} from './sandbox.mjs'
const origin='https://mujaprime-turso-preview-mujahiid.vercel.app'
export function adminReport(db,{verify,lookup,adminIds}){
 const allowed=new Set(adminIds||[])
 return async req=>{
  const reply=(status,data={ok:false})=>Response.json(data,{status,headers:{
   'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
  }})
  if(req.url!==origin+'/api/mp-sandbox/report')return reply(404)
  if(req.method!=='GET')return reply(405)
  if(req.headers.get('sec-fetch-site')!=='same-origin'||(req.headers.has('origin')&&req.headers.get('origin')!==origin))return reply(403)
  const cookies=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-mp-preview='))
  const session=cookies[0]?.split('=').slice(1).join('=')
  const auth=req.headers.get('authorization')||''
  if(cookies.length!==1||!/^[0-9a-f]{64}$/.test(session)||!/^Bearer [^\s]{1,8185}$/.test(auth))return reply(401)
  try{
   const uid=await member(db,{verify,lookup},auth.slice(7),session)
   if(!allowed.has(uid))return reply(403)
   return reply(200,{...report(db),queued:db.prepare('SELECT count(*) n FROM sandbox_outbox').get().n})
  }catch(e){return reply(e.message==='Rejected'?401:503)}
 }
}
