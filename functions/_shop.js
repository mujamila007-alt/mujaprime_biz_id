import {prepareGoogleChallenge,consumeGoogleNonce,readGoogleBrowserCookie} from './_legacy-google-nonce.js';
import {verifyGoogleIdentity} from './_legacy-google-token.js';
import {consumeLoginAttempt,consumeGlobalLoginAttempt} from './_legacy-rate-limit.js';
import {readAdminToken} from './_admin-auth.js';
import {tursoExecute} from './_turso.js';
import {Buffer} from 'node:buffer';

const cookie='__Host-muja_shop=';
const digest=async value=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))).toString('hex');
const setCookie=value=>cookie+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(value?3600:0);
const fields='id,title,amount,created,state';
const available="(SELECT count(*) FROM shop_orders WHERE product=? AND state IN ('paid','pending'))<?";
export async function catalogItem(env,id){
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,220}$/.test(id))return null;
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.hostname!=='mujaprime-production-mujamila.aws-ap-southeast-1.turso.io'||u.protocol!=='libsql:'||u.username||u.password||u.port||u.search||u.hash||!['','/'].includes(u.pathname))return null;
 const response=await tursoExecute(env,[{
  sql:"SELECT p.id,p.name,p.price,p.stock FROM products p WHERE p.id=? AND p.active=1 AND NOT EXISTS(SELECT 1 FROM products c WHERE c.parent=p.id AND c.active=1) LIMIT 1",args:[id]
 }]);
 const row=response[0]?.response?.result?.rows?.[0];
 if(!row||row[0]?.value!==id)return null;
 const name=row[1]?.value,price=Number(row[2]?.value),units=Number(row[3]?.value);
 return typeof name==='string'&&name&&Number.isSafeInteger(price)&&price>0&&price<=1e9&&Number.isSafeInteger(units)&&units>0?{name,id,price,units}:null;
}
const reply=(body,status=200,value)=>Response.json(body,{status,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...(value?{'Set-Cookie':value}:{})
}});
const deny=(status=403)=>reply({ok:false},status);
export async function shop({request,env},verify=verifyGoogleIdentity,lookup=catalogItem){
 const url=new URL(request.url),db=env.SHOP;
 if(url.origin!=='https://www.mujaprime.biz.id'||env.SHOP_ENABLED!=='true'||!db)return deny(503);
 const checkout=env.SHOP_CHECKOUT_ENABLED==='true'&&env.TRANSACTION_HOLD==='false'&&!!env.SHOP_TRANSFER_INFO?.trim();
 const registration=env.SHOP_SIGNUP_ENABLED==='true';
 const now=Date.now();
 try{
  const cookies=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim());
  const keys=cookies.filter(x=>x.startsWith(cookie));
  const key=keys.length===1?keys[0].slice(cookie.length):'';
  const hash=/^[a-f0-9]{64}$/.test(key)?await digest(key):null;
  const user=hash?await db.prepare('SELECT m.id,m.email,m.name FROM shop_members m JOIN shop_sessions s ON s.member=m.id WHERE s.digest=? AND s.expires>? AND m.active=1').bind(hash,now).first():null;
  if(request.method==='GET'){
   if(url.searchParams.has('admin')){
    if(!await readAdminToken(request,env))return deny();
    const rows=await db.prepare("SELECT o.id,o.title,o.amount,o.created,o.state,m.name,m.email FROM shop_orders o JOIN shop_members m ON m.id=o.member WHERE o.state='pending' ORDER BY o.created LIMIT 100").all();
    return reply({ok:true,queue:rows.results});
   }
   const product=url.searchParams.get('product');
   const item=checkout&&product?await lookup(env,product):null;
   const offer=item&&await db.prepare('SELECT 1 AS ok WHERE '+available).bind(product,item.units).first()?{name:item.name,price:item.price,id:item.id}:null;
   const orders=user?(await db.prepare('SELECT '+fields+' FROM shop_orders WHERE member=? ORDER BY created DESC LIMIT 20').bind(user.id).all()).results:[];
   return reply({ok:true,registration,checkout,offer:offer??null,user:user??null,orders,transfer:orders.some(o=>o.state==='pending')?env.SHOP_TRANSFER_INFO:null});
  }
  if(request.method!=='POST'||request.headers.get('Origin')!==url.origin||request.headers.get('X-Muja-Google')!=='1'||request.headers.get('Content-Type')!=='application/json')return deny();
  const reader=request.body?.getReader();
  if(!reader)return deny(400);
  let raw='',size=0;
  const decoder=new TextDecoder();
  while(true){
   const {value,done}=await reader.read();if(done)break;
   size+=value.length;if(size>12000){await reader.cancel();return deny(413);}
   raw+=decoder.decode(value,{stream:true});
  }
  raw+=decoder.decode();
  if(raw.length>12000)return deny(413);
  const b=JSON.parse(raw);
  if(b.action==='logout'){
   if(hash)await db.prepare('DELETE FROM shop_sessions WHERE digest=?').bind(hash).run();
   return reply({ok:true},200,setCookie(''));
  }
  if(b.action==='review'){
   const admin=await readAdminToken(request,env);
   if(!admin||!['paid','cancelled'].includes(b.state))return deny();
   const receipt=b.state==='paid'?String(b.receipt||'').trim().toUpperCase():null;
   if(b.state==='paid'&&(!checkout||!/^[-A-Z0-9_.]{6,80}$/.test(receipt)))return deny();
   const row=await db.prepare("UPDATE shop_orders SET state=?,receipt=?,reviewer=?,reviewed=? WHERE id=? AND amount=? AND state='pending' RETURNING id")
    .bind(b.state,receipt,admin.email,now,b.id,b.amount).first();
   return row?reply({ok:true}):deny(409);
  }
  if(b.action==='order'){
   if(!checkout||!user||!Number.isSafeInteger(b.price)||typeof b.product!=='string'||typeof b.id!=='string'||!/^[-a-f0-9]{36}$/.test(b.id))return deny();
   const item=await lookup(env,b.product);
   if(!item||item.price!==b.price)return deny(409);
   const row=await db.prepare("INSERT INTO shop_orders(id,member,product,title,amount,created) SELECT ?,?,?,?,?,? WHERE "+available+
    " AND EXISTS(SELECT 1 FROM shop_sessions s JOIN shop_members m ON m.id=s.member WHERE s.digest=? AND s.member=? AND s.expires>? AND m.active=1) ON CONFLICT DO NOTHING RETURNING id")
    .bind(b.id,user.id,item.id,item.name,item.price,now,item.id,item.units,hash,user.id,Date.now()).first();
   const existing=row||await db.prepare('SELECT id FROM shop_orders WHERE id=? AND member=? AND product=? AND amount=?').bind(b.id,user.id,b.product,b.price).first();
   return existing?reply({ok:true,id:existing.id}):deny(409);
  }
  if(user)return deny(409);
  if(b.action==='challenge'){
   const c=await prepareGoogleChallenge({DB:db,AUTH_SECRET:env.AUTH_SECRET,LEGACY_RECOVERY_ENABLED:'true'},request,'shop');
   if(c)await db.prepare('DELETE FROM muja_google_nonce WHERE expires_at<=?').bind(now).run();
   return c?reply({ok:true,nonce:c.nonce,clientId:env.GOOGLE_CLIENT_ID},200,c.cookie):deny();
  }
  if(!['register','login'].includes(b.action)||typeof b.nonce!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(b.nonce))return deny();
  if(!await consumeLoginAttempt(db,env,request,now,'shop')||!await consumeGlobalLoginAttempt(db,now,'shop'))return deny(429);
  const identity=await verify(env,b.credential,Math.floor(now/1000),b.nonce);
  if(!identity?.email_verified||!await consumeGoogleNonce(db,b.nonce,readGoogleBrowserCookie(request)))return deny();
  if(b.action==='register'){
   if(!registration||typeof b.name!=='string'||!b.name.trim()||b.name.length>80)return deny();
   await db.prepare('INSERT INTO shop_members(id,subject,email,name) VALUES(?,?,?,?) ON CONFLICT DO NOTHING')
    .bind(crypto.randomUUID(),identity.sub,identity.email,b.name.trim()).run();
  }
  const member=await db.prepare('SELECT id FROM shop_members WHERE subject=? AND email=? AND active=1').bind(identity.sub,identity.email).first();
  if(!member)return deny();
  const value=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
  await db.prepare('DELETE FROM shop_sessions WHERE expires<=?').bind(now).run();
  await db.prepare('INSERT INTO shop_sessions VALUES(?,?,?)').bind(await digest(value),member.id,now+3600000).run();
  return reply({ok:true},200,setCookie(value));
 }catch{console.warn('Shop request could not be processed');return deny(409);}
}
