const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const validEmail=v=>typeof v==='string'&&v.length<=320&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)&&v===v.trim().toLowerCase();
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_.:@+-]{1,220}$/.test(v);
const validHash=v=>typeof v==='string'&&/^scrypt\$16384\$8\$1\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{86}$/.test(v);
const validPhone=v=>typeof v==='string'&&v.length<=100;
export default {async fetch(req,env){
 const enc=new TextEncoder(),a=enc.encode(req.headers.get('Authorization')||''),b=enc.encode('Bearer '+env.AUTH_TOKEN);
 if(!env.AUTH_TOKEN||a.length!==b.length||!crypto.subtle.timingSafeEqual(a,b))return reply({error:'Unauthorized'},401);
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 try{
  const raw=await req.text();if(raw.length>16000)return reply({error:'Payload too large'},413);
  const p=JSON.parse(raw),db=env.DB,now=Date.now();
  const one=(sql,...args)=>db.prepare(sql).bind(...args).first();
  if(p.action==='health'){await one('SELECT COUNT(*) AS n FROM muja_member_auth');return reply({ok:true});}
  if(!validEmail(p.email))return reply({error:'Invalid email'},400);
  if(p.action==='get')return reply({row:await one('SELECT * FROM muja_member_auth WHERE email=?',p.email)});
  if(!validId(p.id))return reply({error:'Invalid registration'},400);
  const e=p.email,id=p.id,ver=p.ver;
  if(p.action==='reserve'||p.action==='adminSet'){
   if(!validHash(p.hash)||!validPhone(p.whatsapp))return reply({error:'Invalid credentials'},400);
   const sql=p.action==='reserve'
    ?"INSERT INTO muja_member_auth(email,whatsapp,registration_id,password_hash,status) VALUES(?,?,?,?,'pending') ON CONFLICT DO NOTHING RETURNING session_version"
    :"INSERT INTO muja_member_auth(email,whatsapp,registration_id,password_hash,status) VALUES(?,?,?,?,'active') ON CONFLICT(email) DO UPDATE SET whatsapp=excluded.whatsapp,password_hash=excluded.password_hash,status='active',password_set_at=CURRENT_TIMESTAMP,failed_attempts=0,locked_until=NULL,session_version=muja_member_auth.session_version+1 WHERE muja_member_auth.registration_id=excluded.registration_id RETURNING session_version";
   const row=await one(sql,e,p.whatsapp,id,p.hash);return reply({row});
  }
  if(!Number.isSafeInteger(ver)||ver<1)return reply({error:'Invalid session'},400);
  let row;
  if(p.action==='success')row=await one("UPDATE muja_member_auth SET failed_attempts=0,locked_until=NULL,status='active' WHERE email=? AND registration_id=? AND session_version=? AND (locked_until IS NULL OR locked_until<=?) RETURNING session_version",e,id,ver,now);
  else if(p.action==='fail')row=await one("UPDATE muja_member_auth SET failed_attempts=CASE WHEN locked_until IS NOT NULL AND locked_until<=? THEN 1 ELSE failed_attempts+1 END,locked_until=CASE WHEN locked_until IS NOT NULL AND locked_until<=? THEN NULL WHEN failed_attempts+1>=8 THEN ? ELSE NULL END WHERE email=? AND registration_id=? AND session_version=? AND (locked_until IS NULL OR locked_until<=?) RETURNING session_version",now,now,now+900000,e,id,ver,now);
  else if(p.action==='logout')row=await one("UPDATE muja_member_auth SET session_version=session_version+1 WHERE email=? AND registration_id=? AND session_version=? AND status='active' RETURNING session_version",e,id,ver);
  else if(p.action==='change'){
   if(!validHash(p.hash))return reply({error:'Invalid hash'},400);
   row=await one("UPDATE muja_member_auth SET password_hash=?,password_set_at=CURRENT_TIMESTAMP,failed_attempts=0,locked_until=NULL,session_version=session_version+1 WHERE email=? AND registration_id=? AND session_version=? AND status='active' RETURNING session_version",p.hash,e,id,ver);
  }else if(p.action==='profile'){
   if(!validPhone(p.whatsapp))return reply({error:'Invalid phone'},400);
   row=await one("UPDATE muja_member_auth SET whatsapp=? WHERE email=? AND registration_id=? AND session_version=? AND status='active' RETURNING session_version",p.whatsapp,e,id,ver);
  }else return reply({error:'Invalid action'},400);
  return reply({row});
 }catch(err){
  if(String(err?.message||'').includes('UNIQUE constraint failed'))return reply({row:null});
  console.error('Member auth storage error',err?.name);return reply({error:'Storage unavailable'},503);
 }
}};