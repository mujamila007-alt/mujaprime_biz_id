const bytes=s=>new TextEncoder().encode(s)
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',bytes(s)))
async function verifier(password,salt){
 const k=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations:100000,hash:'SHA-256'},k,256))
}
async function account(r,db,path){
 const now=Math.floor(Date.now()/1000)
 const q=(s,...args)=>db.prepare(s).bind(...args)
 const cookie=(r.headers.get('cookie')||'').match(/(?:^|; *)__Host-mpnew=([a-f0-9]{64})(?:;|$)/)?.[1]
 const token=cookie?await digest(cookie):''
 const session=(value,ttl)=>Response.json({ok:true},{headers:{'Cache-Control':'no-store','Set-Cookie':'__Host-mpnew='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+ttl}})
 if(path==='/api/account'&&r.method==='GET'){
  if(!token)return reply({error:'Masuk dahulu'},401)
  const user=await q('SELECT c.id,c.email,p.name,p.wa FROM sessions s JOIN customers c ON c.id=s.customer_id JOIN profiles p ON p.customer_id=c.id WHERE s.digest=? AND s.expires>?',token,now).first()
  if(!user)return reply({error:'Sesi berakhir'},401)
  const {results:orders}=await q('SELECT id,status,total,created_at FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 50',user.id).all()
  const totals=await q("SELECT COALESCE(SUM(CASE WHEN unit='points' THEN amount ELSE 0 END),0) AS points, COALESCE(SUM(CASE WHEN unit='IDR' THEN amount ELSE 0 END),0) AS balance FROM ledger WHERE customer_id=?",user.id).first()
  const isAdmin=!!(await q('SELECT 1 FROM catalog_admins WHERE customer_id=?',user.id).first())
  return reply({isAdmin,accountId:user.id,name:user.name,email:user.email,wa:user.wa,...totals,orders})
 }
 if(r.method!=='POST'||r.headers.get('origin')!==new URL(r.url).origin||r.headers.get('content-type')!=='application/json')return reply({error:'Permintaan ditolak'},403)
 if(path==='/api/logout'){
  if(token)await q('DELETE FROM sessions WHERE digest=?',token).run()
  return session('',0)
 }
 if(!['/api/register','/api/login'].includes(path))return reply({},404)
 if(Number(r.headers.get('content-length')??9999)>4096)return reply({},413)
 const body=await r.json().catch(()=>null)
 const email=typeof body?.email==='string'?body.email.trim().toLowerCase():''
 const password=body?.password
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=='string'||password.length<12||password.length>128)return reply({error:'Periksa email dan kata sandi (12–128 karakter).'},400)
 const bucket=Math.floor(now/900)
 for(const part of ['ip/'+r.headers.get('cf-connecting-ip'),'email/'+email]){
  const id=await digest(bucket+'/'+part)
  const x=await q('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts',id,now+900).first()
  if(x.attempts>(part.startsWith('ip/')?30:8))return reply({error:'Coba lagi dalam 15 menit.'},429)
 }
 const deny=()=>reply({error:'Data akun tidak sesuai atau sudah digunakan.'},400)
 let id
 if(path==='/api/register'){
  if(typeof body.name!=='string'||!body.name.trim()||body.name.length>80||typeof body.wa!=='string'||! /^(?:08|628|\+628)\d{8,12}$/.test(body.wa))return reply({error:'Periksa nama dan nomor WhatsApp.'},400)
  id=crypto.randomUUID()
  const salt=crypto.randomUUID(),hash=await verifier(password,salt)
  try{await db.batch([q('INSERT INTO customers(id,email) VALUES(?,?)',id,email),q('INSERT INTO profiles VALUES(?,?,?,?,?)',id,body.name.trim(),body.wa.replace(/^0/,'62').replace(/^\+/,''),salt,hash)])}catch(e){if(String(e).includes('UNIQUE'))return deny();throw e}
 }else{
  const u=await q('SELECT p.customer_id,p.salt,p.verifier FROM profiles p JOIN customers c ON p.customer_id=c.id WHERE c.email=?',email).first()
  const hash=await verifier(password,u?.salt||crypto.randomUUID())
  if(!u||hash!==u.verifier)return deny()
  id=u.customer_id
 }
 const raw=hex(crypto.getRandomValues(new Uint8Array(32)))
 await db.batch([q('DELETE FROM limits WHERE expires<?',now),q('DELETE FROM sessions WHERE expires<? OR digest=?',now,token),q('INSERT INTO sessions VALUES(?,?,?)',await digest(raw),id,now+86400)])
 return session(raw,86400)
}
