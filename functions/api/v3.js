import { randomBytes, createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { tursoExecute } from '../_turso.js';
import { readAdminToken } from '../_admin-auth.js';
import { verifyGoogleIdentity } from '../_legacy-google-token.js';

const random = () => randomBytes(32).toString('base64url');
const hash = s => createHash('sha256').update(s).digest('hex');
// The browser KDF output is a bearer credential. Never log it or persist it directly.
// Only the salted, domain-separated HMAC is stored. Keep AUTH_SECRET stable across deploys.
function verifier(env,credential,salt){
 requireOk(typeof env.AUTH_SECRET==='string' && env.AUTH_SECRET.length>=32,503,'Konfigurasi autentikasi belum tersedia.');
 requireOk(typeof credential==='string' && /^[a-f0-9]{64}$/.test(credential));
 return createHmac('sha256',env.AUTH_SECRET).update('muja/v3/credential-v1:').update(salt).update(':').update(credential).digest();
}
const origin = 'https://www.mujaprime.biz.id';
const cookie = (name,value,age) => '__Host-v3'+name+'='+value+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age;
const reply = (data,status=200,set) => Response.json(data,{status,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...(set?{'Set-Cookie':set}:{})
}});
function requireOk(test,status=400,error='Periksa data yang diisi.'){
 if(!test) throw reply({error},status);
}
function jpeg(s,max){
 requireOk(typeof s==='string' && s.length<=max && /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(s));
 const bytes=Buffer.from(s.slice(23),'base64');
 requireOk(bytes.length>100 && bytes.readUInt16BE(bytes.length-2)===0xffd9);
 return s;
}
const fields="id,title,product,price,amount,method,reward,created,expires,CASE WHEN state='waiting' AND expires<=unixepoch()*1000 THEN 'expired' ELSE state END AS state";
const prices={3000:3420,6000:6421,10000:10452,12000:12420,15000:15942,20000:20842,26000:26415,37000:37512,39000:39845,50000:50642};
const amount="CASE WHEN ?='qris' THEN CASE price "+Object.entries(prices).map(([p,v])=>'WHEN '+p+' THEN '+v).join(' ')+' ELSE price END ELSE price END';
const balance='coalesce((SELECT sum(delta) FROM v3_points WHERE member=u.id),0)';
async function run(env,sql,...args){
 const [{response:{result}}]=await tursoExecute(env,[{sql,args}]);
 return result.rows.map(row=>Object.fromEntries(row.map(({type,value},i)=>[result.cols[i].name,type==='integer'?Number(value):value??null])));
}
export async function onRequest(context){
 try { return await handle(context); }
 catch(e){
  if(e instanceof Response)return e;
  console.error('v3 request failed',e?.name);
  return reply({error:'Layanan belum tersedia. Coba lagi nanti.'},503);
 }
}
async function handle({request:r,env}){
 requireOk(env.MP_V3==='true' && new URL(r.url).origin===origin,503);
 requireOk(r.method==='POST' && r.headers.get('Origin')===origin && r.headers.get('Content-Type')==='application/json',403);
 const length=Number(r.headers.get('Content-Length'));
 requireOk(length>0 && length<=1000000,413);
 const b=await r.json().catch(()=>null);
 requireOk(typeof b?.action==='string');
 const {action:a,id,method}=b, now=Date.now();
 const all=(...args)=>run(env,...args), one=async(...args)=>(await all(...args))[0];
 const read=name=>(r.headers.get('cookie')||'').split(/;\s*/).find(x=>x.startsWith('__Host-v3'+name+'='))?.split('=')[1]||'';
 const digest=hash(read('sid'));
 const limit=async (key,n)=>{
  requireOk(await one(`INSERT INTO v3_limits VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET bucket=excluded.bucket,
   attempts=CASE WHEN bucket=excluded.bucket THEN attempts+1 ELSE 1 END RETURNING attempts`,hash(key),Math.floor(now/60000)).then(x=>x.attempts<=n),429,'Tunggu satu menit sebelum mencoba lagi.');
 };
 const issue=async member=>{
  const sid=random();
  requireOk(await one('INSERT INTO v3_sessions SELECT ?,id,? FROM v3_users WHERE id=? AND active=1 AND password IS ? RETURNING member',hash(sid),now+604800000,member.id,member.password),401);
  return reply({ok:true},200,cookie('sid',sid,604800));
 };
 const name=String(b.name||'').trim(),wa=String(b.wa||'').trim();
 const profile=()=>requireOk(name.length>=2 && name.length<=80 && /^\+?[0-9]{8,15}$/.test(wa));
 const writable=()=>requireOk(env.TRANSACTION_HOLD==='false' && env.MP_V3_PAYMENTS==='true',503,'Transaksi sedang ditahan.');
 if(a==='logout'){
  await all('DELETE FROM v3_sessions WHERE digest=?',digest);
  return reply({ok:true},200,cookie('sid','',0));
 }
 if(['challenge','google','register','login','reset'].includes(a)){
  await limit('ip:'+r.headers.get('CF-Connecting-IP'),20);
  if(a==='challenge'){
   await all('DELETE FROM v3_limits WHERE bucket<?',Math.floor(now/60000)-120);
   requireOk(env.GOOGLE_CLIENT_ID,503);
   const nonce=random(),key=random();
   await all('DELETE FROM v3_nonces WHERE expires<=?',now);
   await all('INSERT INTO v3_nonces VALUES(?,?)',hash(key+nonce),now+300000);
   return reply({nonce,client:env.GOOGLE_CLIENT_ID},200,cookie('nonce',key,300));
  }
  if(a==='google'){
   requireOk(typeof b.nonce==='string' && read('nonce') && await one('DELETE FROM v3_nonces WHERE digest=? AND expires>? RETURNING digest',hash(read('nonce')+b.nonce),now),401);
   const g=await verifyGoogleIdentity(env,b.credential,Math.floor(now/1000),b.nonce).catch(()=>null);
   requireOk(g?.sub && g.email_verified,401);
   await all('INSERT OR IGNORE INTO v3_users(id,email,name,google,created) VALUES(?,?,?,?,?)',random(),g.email,g.email.split('@')[0].slice(0,80),g.sub,now);
   const user=await one('SELECT id,password FROM v3_users WHERE google=? AND active=1',g.sub);
   requireOk(user,409,'Gunakan metode masuk yang terdaftar.');
   return issue(user);
  }
  const email=String(b.email||'').trim().toLowerCase();
  requireOk(email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
  await limit('mail:'+email,8);
  if(a==='login'){
   await all('DELETE FROM v3_sessions WHERE expires<=?',now);
   const u=await one('SELECT id,salt,password FROM v3_users WHERE email=? AND active=1',email);
   const key=verifier(env,b.credential,u?.salt||random());
   requireOk(u?.password && timingSafeEqual(key,Buffer.from(u.password,'hex')),401,'Email atau kata sandi salah.');
   return issue(u);
  }
  const salt=random(),recovery=random(),password=verifier(env,b.credential,salt).toString('hex');
  if(a==='reset'){
   requireOk(await one('UPDATE v3_users SET password=?,salt=?,recovery=? WHERE email=? AND recovery=? AND active=1 RETURNING id',password,salt,hash(recovery),email,hash(String(b.code))),403,'Kode pemulihan tidak berlaku.');
  }else{
   profile();
   requireOk(await one('INSERT OR IGNORE INTO v3_users(id,email,name,wa,password,salt,recovery,created,photo) VALUES(?,?,?,?,?,?,?,?,?) RETURNING id',random(),email,name,wa,password,salt,hash(recovery),now,b.photo?jpeg(b.photo,90000):null),409,'Akun tidak dapat dibuat. Coba masuk.');
  }
  return reply({recovery});
 }
 if(a.startsWith('admin.')){
  const admin=await readAdminToken(r,env);
  requireOk(admin,403);
  if(a==='admin.list')return reply({
   stats:await one("SELECT count(*) orders,coalesce(sum(CASE WHEN state='paid' THEN amount END),0) revenue,(SELECT count(*) FROM v3_users) members FROM v3_orders"),
   orders:await all("SELECT "+fields+",member FROM v3_orders ORDER BY state='review' DESC,created DESC LIMIT 200"),
   users:await all('SELECT id,name,email,wa,active,'+balance+' points FROM v3_users u ORDER BY created DESC LIMIT 200'),
   settings:await all('SELECT * FROM v3_settings'),methods:await all('SELECT * FROM v3_methods'),products:await all('SELECT id,name,price,active FROM products ORDER BY name LIMIT 500')
  });
  requireOk(typeof id==='string');
  if(a==='admin.proof')return reply(await one('SELECT jpeg FROM v3_proofs WHERE purchase=?',id)||{},200);
  writable();
  if(a==='admin.review'){
   requireOk(['paid','rejected'].includes(b.state));
   requireOk(await one("UPDATE v3_orders SET state=?,reviewer=?,reviewed=? WHERE id=? AND state='review' RETURNING id",b.state,admin.email,now,id),409);
  }else{
   requireOk(env.MP_V3_MANAGE==='true',403);
   const updates={'admin.setting':'UPDATE v3_settings SET value=? WHERE id=?','admin.method':'UPDATE v3_methods SET enabled=? WHERE id=?','admin.member':'UPDATE v3_users SET active=? WHERE id=?','admin.product':'UPDATE products SET active=? WHERE id=?','admin.price':'UPDATE products SET price=? WHERE id=?'};
   if(a==='admin.points'){
    requireOk(Number.isSafeInteger(b.value)&&Math.abs(b.value)<=100000 && typeof b.key==='string' && b.key.length===36);
    requireOk(await one("INSERT OR IGNORE INTO v3_points SELECT ?,id,?,?,? FROM v3_users u WHERE id=? AND "+balance+"+?>=0 RETURNING id",'adj:'+b.key,b.value,'admin:'+admin.email,now,id,b.value),409);
   }else{
    requireOk(Object.hasOwn(updates,a) && (a==='admin.setting'?Number.isSafeInteger(b.value)&&b.value>=1&&b.value<=1440:a==='admin.price'?Number.isSafeInteger(b.value)&&b.value>0&&b.value<=1e9:[0,1].includes(b.value)));
    requireOk(await one(updates[a]+' RETURNING id',b.value,id),404);
    await all('INSERT INTO v3_audit VALUES(?,?,?,?)',admin.email,a+'='+b.value,id,now);
   }
  }
  return reply({ok:true});
 }
 const u=await one('SELECT u.id,email,name,wa,photo,created,'+balance+' points FROM v3_users u JOIN v3_sessions s ON s.member=u.id WHERE digest=? AND expires>? AND active=1',digest,now);
 requireOk(u,401,'Masuk terlebih dahulu.');
 if(a==='rewards')return reply({rewards:await all('SELECT id,title,cost FROM v3_rewards WHERE active=1 ORDER BY cost')});
 if(a==='redeem'){
  writable();
  requireOk(typeof b.key==='string' && b.key.length===36 && typeof id==='string');
  requireOk(await one(`INSERT OR IGNORE INTO v3_redemptions SELECT ?,u.id,r.title,r.cost,? FROM v3_rewards r JOIN v3_users u ON u.id=?
   WHERE r.id=? AND r.active=1 AND r.cost=? AND r.cost<=${balance} RETURNING id`,'redeem:'+b.key,now,u.id,id,b.cost),409,'Periksa saldo poin dan riwayat penukaran.');
  return reply({ok:true});
 }
 if(a==='me')return reply({user:u,orders:await all('SELECT '+fields+' FROM v3_orders WHERE member=? ORDER BY created DESC LIMIT 100',u.id),redemptions:await all('SELECT title,cost,created FROM v3_redemptions WHERE member=? ORDER BY created DESC LIMIT 100',u.id)});
 if(a==="password"){
  await limit("password:"+u.id,5);
  requireOk(b.credential!==b.newCredential);
  const old=await one("SELECT salt,password FROM v3_users WHERE id=?",u.id);
  requireOk(old.password && timingSafeEqual(verifier(env,b.credential,old.salt),Buffer.from(old.password,"hex")),403,"Periksa kata sandi atau gunakan Google.");
  const salt=random();
  requireOk(await one("UPDATE v3_users SET salt=?,password=? WHERE id=? AND password=? RETURNING id",salt,verifier(env,b.newCredential,salt).toString("hex"),u.id,old.password),409);
  return reply({ok:true},200,cookie("sid","",0));
 }
 if(a==='profile'){
  profile();
  await all('UPDATE v3_users SET name=?,wa=?,photo=coalesce(?,photo) WHERE id=?',name,wa,b.photo?jpeg(b.photo,90000):null,u.id);
  return reply({ok:true});
 }
 writable();
 if(a==='methods')return reply({methods:(await all('SELECT id FROM v3_methods WHERE enabled=1')).map(m=>m.id)});
 if(a==='buy'){
  requireOk(typeof b.key==='string' && b.key.length===36 && typeof b.product==='string' && typeof method==='string');
  await limit('order:'+u.id,10);
  await all(`INSERT INTO v3_orders(id,member,request,product,title,price,reward,amount,method,created,expires)
   SELECT ?,?,?,p.id,p.name,p.price,coalesce(d.reward,0),${amount},?,?,?+60000*(SELECT value FROM v3_settings WHERE id='payment_minutes')
   FROM products p LEFT JOIN catalog_details d ON d.product=p.id
   WHERE p.id=? AND p.active=1 AND p.price=? AND p.price>0 AND p.stock>0
   AND (p.parent IS NULL OR EXISTS(SELECT 1 FROM products parent WHERE parent.id=p.parent AND parent.active=1))
   AND NOT EXISTS(SELECT 1 FROM products c WHERE c.parent=p.id AND c.active=1)
   AND coalesce(json_extract(d.public_fields,'$.productType'),p.kind,'') NOT IN ('collection','collection2')
   AND EXISTS(SELECT 1 FROM v3_methods WHERE id=? AND enabled=1)
   AND p.stock>(SELECT count(*) FROM v3_orders WHERE product=p.id AND (state IN ('paid','review') OR (state='waiting' AND expires>?)))
   ON CONFLICT(member,request) DO NOTHING`,random(),u.id,b.key,method,method,now,now,b.product,b.price,method,now);
  const order=await one('SELECT '+fields+' FROM v3_orders WHERE member=? AND request=?',u.id,b.key);
  requireOk(order && order.method===method && order.product===b.product && order.price===b.price,409,'Periksa harga, stok atau metode pembayaran.');
  return reply(order);
 }
 requireOk(typeof id==='string');
 if(a==='method'){
  requireOk(typeof method==='string' && await one("UPDATE v3_orders SET method=?,amount="+amount+" WHERE id=? AND member=? AND state='waiting' AND expires>? AND EXISTS(SELECT 1 FROM v3_methods WHERE id=? AND enabled=1) RETURNING id",method,method,id,u.id,now,method),409);
 }else if(a==='proof'){
  requireOk(await one("INSERT OR IGNORE INTO v3_proofs SELECT id,?,? FROM v3_orders WHERE id=? AND member=? AND state='waiting' AND expires>? AND method=? AND amount=? RETURNING purchase",jpeg(b.photo,950000),now,id,u.id,now,b.method,b.amount),409,'Periksa kembali status dan nominal pesanan.');
 }else requireOk(a==='order');
 const order=await one('SELECT '+fields+' FROM v3_orders WHERE id=? AND member=?',id,u.id);
 requireOk(order,404);
 return reply({...order,serverTime:Date.now()});
}
