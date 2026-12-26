const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
async function catalog({request,env}){
  if(request.method!=='GET') return reply({error:'method'},405)
  if(!env.CLEAN_DB) return reply({error:'unavailable'},503)
  const parent=new URL(request.url).searchParams.get('parent')
  if(parent!==null&&!/^[a-zA-Z0-9_-]{1,80}$/.test(parent)) return reply({error:'parent'},400)
  try {
    const sql=`SELECT id,parent_id,name,method,price,stock,points FROM products
      WHERE active=1 AND parent_id IS ? AND (parent_id IS NULL OR EXISTS
        (SELECT 1 FROM products p WHERE p.id=products.parent_id AND p.parent_id IS NULL
         AND p.active=1 AND p.method IN ('list','list2')))
      ORDER BY position,id LIMIT 500`
    const {results}=await env.CLEAN_DB.prepare(sql).bind(parent).all()
    return reply({products:results})
  }catch{return reply({error:'unavailable'},503)}
}

async function admin({request,env}){
  if(request.method!=='POST')return reply({error:'method'},405)
  if(!env.CLEAN_DB||!env.CLEAN_ADMIN_KEY||env.CLEAN_ADMIN_KEY.length<32)return reply({error:'unavailable'},503)
  if(request.headers.get('authorization')!=='Bearer '+env.CLEAN_ADMIN_KEY)return reply({error:'unauthorized'},401)
  if(request.headers.get('origin')&&request.headers.get('origin')!==new URL(request.url).origin)return reply({error:'origin'},403)
  const body=await request.json().catch(()=>null)
  const bad=()=>reply({error:'invalid'},400)
  if(!body||typeof body.name!=='string'||!body.name.trim()||body.name.length>120)return bad()
  const {method,price=0,stock=0,points=0,parent=null,active=false}=body
  if(!['direct','list','list2'].includes(method)||typeof active!=='boolean')return bad()
  if(parent!==null&&(typeof parent!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(parent)||method!=='direct'))return bad()
  if(![price,stock,points].every(n=>Number.isSafeInteger(n)&&n>=0)||price>999999999999||stock>999999999||points>999999999||(method==='direct'&&!price))return bad()
  const id=crypto.randomUUID()
  try{
    const r=await env.CLEAN_DB.prepare(`INSERT INTO products(id,parent_id,name,method,price,stock,points,active)
      SELECT ?,?,?,?,?,?,?,? WHERE ? IS NULL OR EXISTS
      (SELECT 1 FROM products WHERE id=? AND parent_id IS NULL AND method IN ('list','list2'))`)
      .bind(id,parent,body.name.trim(),method,price,stock,points,Number(active),parent,parent).run()
    return r.meta.changes===1?reply({id},201):reply({error:'parent'},409)
  }catch{return reply({error:'unavailable'},503)}
}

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
  return reply({name:user.name,email:user.email,wa:user.wa,...totals,orders})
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

const html="<!doctype html><html lang=\"id\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>MUJAPRIME | Katalog</title>\n<style>\n*{box-sizing:border-box}body{margin:0;background:#101116;color:#fafafa;font:16px/1.55 system-ui,sans-serif}header,main{max-width:1024px;margin:auto;padding:22px}header,nav,.row{display:flex;align-items:center;justify-content:space-between;gap:18px}header{border-bottom:1px solid #313138}a{color:#ffad58;text-decoration:none}header>a{font-weight:950;letter-spacing:-.04em;font-size:21px;color:#ff943b}nav a{font-size:14px}h1{font-size:clamp(26px,4vw,40px);line-height:1.15;letter-spacing:-.04em;margin:30px 0}h2{font-size:20px;margin:0}section,.card{background:#1b1c23;padding:24px;border-radius:18px;border:1px solid #30313a}p,small{color:#b6b7c0}.empty{text-align:center;padding:70px 18px}.empty b{display:block;font-size:42px;color:#ffa24c}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(235px,100%),1fr));gap:15px}form{display:grid;gap:16px}input,button{font:inherit;border-radius:10px;padding:12px 15px;width:100%}input{margin-top:6px;color:white;background:#101116;border:1px solid #454551}button{background:#ff973e;color:#211100;font-weight:750;cursor:pointer;border:0}button:disabled{opacity:.6}.auth{max-width:470px;margin:25px auto}.row{flex-wrap:wrap}.row button{width:auto}#error{color:#ffb490}strong{overflow-wrap:anywhere}article{padding:16px 0;border-bottom:1px solid #363740}@media(max-width:430px){header,main{padding:16px}nav{gap:12px}header>a{font-size:18px}}\n</style>\n<header><a href=\"/\">MUJAPRIME</a><nav><a href=\"/\">Katalog</a><a href=\"/akun-saya/\">Akun saya</a></nav></header><main id=\"app\" aria-live=\"polite\">Memuat…</main>\n<script src=\"/app.js\" defer></script></html>\n"
const js="const app=document.querySelector('#app'),url=new URL(location.href)\nconst money=n=>'Rp'+n.toLocaleString('id-ID')\nconst esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\"','&quot;')\nasync function api(path,data){\n const r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'})\n if(r.status===401)return null\n const j=await r.json()\n if(!r.ok)throw Error(j.error||'Layanan belum tersedia.')\n return j\n}\nfunction auth(reg){\n document.title=reg?'Daftar | MUJAPRIME':'Masuk | MUJAPRIME'\n app.innerHTML=`<section class=\"auth\"><h1>${reg?'Buat akun':'Masuk'}</h1><form>${reg?'<label>Nama lengkap<input name=\"name\" maxlength=\"80\" autocomplete=\"name\" required></label><label>WhatsApp<input type=\"tel\" autocomplete=\"tel\" name=\"wa\" required></label>':''}<label>Email<input type=\"email\" name=\"email\" autocomplete=\"email\" required></label><label>Kata sandi<input type=\"password\" name=\"password\" autocomplete=\"${reg?'new':'current'}-password\" minlength=\"12\" maxlength=\"128\" required><small>Minimal 12 karakter</small></label><button>${reg?'Daftar':'Masuk'}</button></form><p id=\"error\" role=\"alert\"></p>${reg?'<a href=\"/akun-saya/\">Sudah punya akun? Masuk</a>':'<a href=\"/daftar/\">Belum punya akun? Daftar</a>'}</section>`\n app.querySelector('form').onsubmit=async e=>{\n  e.preventDefault()\n  const f=e.target;f.querySelector('button').disabled=true\n  try{await api(reg?'register':'login',Object.fromEntries(new FormData(f)));location.replace('/akun-saya/')}\n  catch(err){document.querySelector('#error').textContent=err.message;f.querySelector('button').disabled=false}\n }\n}\nasync function show(){\n if(url.pathname==='/daftar/')return auth(true)\n if(url.pathname==='/akun-saya/'){\n  const u=await api('account')\n  if(!u)return auth(false)\n  document.title='Akun saya | MUJAPRIME'\n  app.innerHTML=`<div class=\"row\"><h1>${esc(u.name)}</h1><button>Keluar</button></div><div class=\"grid\"><section>Saldo<h2>${money(u.balance)}</h2></section><section>Poin<h2>${u.points}</h2></section></div><h1>Riwayat pesanan</h1><section>${u.orders.map(o=>'<article>'+esc(o.created_at)+' · '+money(o.total)+' · '+esc(o.status)+'</article>').join('')||'Belum ada pesanan.'}</section>`\n  app.querySelector('button').onclick=async()=>{try{await api('logout',{});location.replace('/')}catch{app.querySelector('button').textContent='Coba keluar lagi'}}\n  return\n }\n const id=url.searchParams.get('parent'),item=url.searchParams.get('item')\n const {products}=await api('catalog'+(id?'?parent='+encodeURIComponent(id):''))\n const selected=products.find(p=>p.id===item)\n if(selected){app.innerHTML=`<a href=\"${id?'/?parent='+encodeURIComponent(id):'/'}\">← Kembali</a><h1>${esc(selected.name)}</h1><section><h2>${money(selected.price)}</h2><p>Stok ${selected.stock} · ${selected.points} poin</p>Pemesanan belum dibuka.</section>`;return}\n app.innerHTML=`<h1>${id?'Pilih paket':'Katalog produk'}</h1>${id?'<p><a href=\"/\">← Semua produk</a></p>':''}<div class=\"grid\">${products.map(p=>'<a class=\"card\" href=\"/?'+(p.method==='direct'?(id?'parent='+encodeURIComponent(id)+'&':'')+'item=':'parent=')+encodeURIComponent(p.id)+'\"><h2>'+esc(p.name)+'</h2><p>'+(p.method==='direct'?money(p.price):'Lihat paket →')+'</p></a>').join('')||'<section class=\"empty\"><b>◇</b><h2>Belum ada '+(id?'paket':'produk')+'</h2><p>'+(id?'Paket akan muncul di sini setelah tersedia.':'Produk akan muncul di sini setelah diterbitkan.')+'</p></section>'}</div>`\n}\nwindow.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})\nshow().catch(()=>app.textContent='Layanan belum tersedia. Silakan muat ulang.')\n"
export default {async fetch(request,env){
 const p=new URL(request.url).pathname
 try{
 if(p==='/api/catalog')return await catalog({request,env})
 if(p==='/api/admin-products')return await admin({request,env})
 if(['/api/login','/api/register','/api/logout','/api/account'].includes(p))return await account(request,env.CLEAN_DB,p)
 if(p.startsWith('/api/'))return reply({},404)
 if(!['GET','HEAD'].includes(request.method))return reply({},405)
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",'Content-Type':p==='/app.js'?'application/javascript; charset=utf-8':'text/html; charset=utf-8'}
 if(p==='/app.js')return new Response(js,{headers})
 if(!['/','/akun-saya/','/daftar/','/semua-produk/'].includes(p))return Response.redirect(new URL('/',request.url),302)
 return new Response(html,{headers})
 }catch{return reply({error:'Layanan tidak tersedia.'},503)}
}}
