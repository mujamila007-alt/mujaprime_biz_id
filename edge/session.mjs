const site='https://www.mujaprime.biz.id'
const name='__Host-mp-member'
const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('')
const digest=value=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)).then(hex)
const cookie=(v,ttl)=>name+'='+v+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+ttl

export async function session(req,env,verify,now=Math.floor(Date.now()/1000)){
  const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'})
  const reply=(status,body={ok:false})=>Response.json(body,{status,headers})
  const db=env.MEMBER_DB
  if(req.url!==site+'/api/mp-session'||env.MP_SCOPE!=='production'||!db)return reply(503)
  if(!['GET','POST','DELETE'].includes(req.method))return reply(405)
  if((req.method!=='GET'&&req.headers.get('origin')!==site)||
     (req.headers.has('sec-fetch-site')&&req.headers.get('sec-fetch-site')!=='same-origin'))return reply(403)
  const cookies=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'='))
  if(cookies.length>1)return reply(400)
  const raw=cookies[0]?.slice(name.length+1)
  const old=/^[a-f0-9]{64}$/.test(raw||'')?await digest(raw):null
  try{
    const revoke=()=>db.prepare('UPDATE mp_member_sessions SET revoked=1 WHERE digest=?').bind(old)
    if(req.method==='DELETE'){
      if(old)await revoke().run()
      headers.set('Set-Cookie',cookie('',0))
      return reply(200,{ok:true})
    }
    if(req.method==='GET'){
      if(!old)return reply(401)
      const row=await resolveSession(db,raw,now)
      return row?reply(200,{ok:true,expires:row.expires}):reply(401)
    }
    const auth=req.headers.get('authorization')||''
    const aud=env.MP_GOOGLE_CLIENT_ID
    if(!/^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(aud||''))return reply(503)
    if(auth.length>8192||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth))return reply(401)
    const c=await verify(auth.slice(7),aud)
    if(!c||c.aud!==aud||(c.azp!==undefined&&c.azp!==aud)||!['accounts.google.com','https://accounts.google.com'].includes(c.iss)||
      c.email_verified!==true||typeof c.sub!=='string'||!c.sub.trim()||!Number.isSafeInteger(c.exp)||c.exp<=now)return reply(401)
    const member=await db.prepare('SELECT user_id FROM mp_member_bindings WHERE active=1 AND google_sub=?').bind(c.sub).first()
    if(!member)return reply(401)
    const token=hex(crypto.getRandomValues(new Uint8Array(32)))
    const expires=Math.min(now+1800,c.exp)
    const issue=db.prepare('INSERT INTO mp_member_sessions(digest,user_id,google_sub,expires) VALUES(?,?,?,?)')
      .bind(await digest(token),member.user_id,c.sub,expires)
    const result=await db.batch(old?[issue,revoke()]:[issue])
    if(result[0]?.meta?.changes!==1)return reply(503)
    headers.set('Set-Cookie',cookie(token,expires-now))
    return reply(200,{ok:true,expires})
  }catch{return reply(503)}
}

// Server-side use only. Never serialize this row into an HTTP response.
export async function resolveSession(db,token,now=Math.floor(Date.now()/1000)){
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return null
  return db.prepare(`SELECT s.user_id,s.expires FROM mp_member_sessions s JOIN mp_member_bindings b
    USING(user_id,google_sub) WHERE digest=? AND revoked=0 AND expires>? AND active=1`)
    .bind(await digest(token),now).first()
}
