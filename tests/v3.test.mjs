import test from 'node:test';
import assert from 'node:assert/strict';
import {env,db,transport} from './v3-fixture.mjs';
import {onRequest} from '../functions/api/v3.js';
import {onRequest as middleware} from '../functions/api/_middleware.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
import {readFileSync as readSource} from 'node:fs';
import {runInNewContext as evaluate} from 'node:vm';
const kdf=evaluate(readSource(new URL('../v3.js',import.meta.url),'utf8')+'\ncustomerCredential',{window:{addEventListener(){}},crypto,TextEncoder});
const origin='https://www.mujaprime.biz.id';
async function call(action,data={},cookie='',status=200,source=origin){
 if(data.password && ['login','reset','register'].includes(action)){
  const {password,...rest}=data;
  data={...rest,credential:await kdf(data.email,password)};
 }
 const body=JSON.stringify({action,...data});
 const request=new Request(origin+'/api/v3',{method:'POST',body,headers:{origin:source,cookie,'content-type':'application/json','content-length':String(Buffer.byteLength(body))}});
 const res=await middleware({request,env,next:()=>onRequest({request,env})});
 const result=await res.json();
 assert.equal(res.status,status,action+' '+(result.error||''));
 return {...result,cookie:res.headers.get('set-cookie')?.split(';')[0]};
}
test('V3 isolated lifecycle',async t=>{
 t.mock.method(globalThis,'fetch',transport);
 const creds={email:'test@example.invalid',password:crypto.randomUUID(),name:'Uji',wa:'08111111111'};
 const {recovery}=await call('register',creds);
 await call('register',creds,'',409);
 await call('login',{...creds,password:crypto.randomUUID()},'',401);
 const {cookie}=await call('login',creds);
 await call('profile',{name:'Profil Baru',wa:creds.wa},cookie);
 assert.equal((await call('me',{},cookie)).user.name,'Profil Baru');
 await call('me',{},cookie,403,'https://other.invalid');
 await call('admin.list',{},cookie,403);
 const other={...creds,email:'other@example.invalid'};
 await call('register',other);
 const stranger=(await call('login',other)).cookie;
 const admin=adminCookie(await createAdminToken(env,'owner')).split(';')[0];
 assert.deepEqual((await call("methods",{},cookie)).methods.sort(),["bsi","dana","gopay","qris"]);
 const photo='data:image/jpeg;base64,'+Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(110),Buffer.from([255,217])]).toString('base64');
 for(const method of ['qris','dana','gopay','bsi']){
  await t.test(method,async()=>{
   const buy={key:crypto.randomUUID(),product:'p',method,price:10000};
   if(method==='qris')await call('buy',{...buy,price:1},cookie,409);
   const {id,amount}=await call('buy',buy,cookie);
   assert.equal(amount,method==='qris'?10452:10000);
   assert.equal((await call('buy',buy,cookie)).id,id);
   await call('order',{id},stranger,404);
   await call('proof',{id,photo,method,amount},stranger,409);
   await call('proof',{id,photo,method,amount},cookie);
   await call('proof',{id,photo,method,amount},cookie,409);
   assert.equal((await call('admin.proof',{id},admin)).jpeg,photo);
   const state=method==='bsi'?'rejected':'paid';
   await call('admin.review',{id,state},admin);
   await call('admin.review',{id,state},admin,409);
   assert.equal((await call('order',{id},cookie)).state,state);
  });
 }
 assert.equal((await call('me',{},cookie)).user.points,150);
 assert.equal((await call('admin.list',{},admin)).stats.revenue,30452);
 db.exec("INSERT INTO v3_rewards VALUES('gift','Hadiah',100,1)");
 const redeem={key:crypto.randomUUID(),id:"gift",cost:100};
 await call("redeem",{...redeem,cost:1},cookie,409);
 await call("redeem",redeem,cookie);
 await call("redeem",redeem,cookie,409);
 await call("redeem",{...redeem,key:crypto.randomUUID()},cookie,409);
 assert.equal((await call("me",{},cookie)).user.points,50);
 env.TRANSACTION_HOLD='true';
 await call('buy',{},cookie,503);
 await call('reset',{...creds,code:recovery},'');
 await call('reset',{...creds,code:recovery},'',403);
 await call('me',{},cookie,401);
 await call('logout',{},stranger);
 await call('me',{},stranger,401);
 assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
});
test('Google synthetic signed identity, nonce replay and existing email isolation',async t=>{
 const {generateKeyPairSync,sign}=await import('node:crypto');
 const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const key={...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256',use:'sig'};
 t.mock.method(globalThis,'fetch',async(url,options)=>url==='https://www.googleapis.com/oauth2/v3/certs'?Response.json({keys:[key]}):transport(url,options));
 env.GOOGLE_CLIENT_ID='12345-localfixture.apps.googleusercontent.com';
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 async function google(sub,email,status){
  const {nonce,cookie}=await call('challenge');
  const iat=Math.floor(Date.now()/1000);
  const input=enc({alg:'RS256',kid:key.kid})+'.'+enc({nonce,iat,exp:iat+300,sub,email,email_verified:true,iss:'https://accounts.google.com',aud:env.GOOGLE_CLIENT_ID});
  const credential=input+'.'+sign('RSA-SHA256',Buffer.from(input),privateKey).toString('base64url');
  const result=await call('google',{nonce,credential},cookie,status);
  await call('google',{nonce,credential},cookie,401);
  return result.cookie;
 }
 const sid=await google('abc','google@example.invalid',200);
 assert.equal((await call('me',{},sid)).user.email,'google@example.invalid');
 await google('other','google@example.invalid',409);
});

test('render original destinations, all QRIS packages and open amount',async()=>{
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const source=name=>readFileSync(new URL('../payment/'+name+'.js',import.meta.url),'utf8');
 const container={};
 const ctx={window:{},atob,document:{getElementById:()=>container}};
 runInNewContext(source('qris-matrix')+'\n'+source('payment-config')+'\nthis.render=(method,price)=>{paymentData={method,price,productName:""};renderPaymentDetail()}',ctx);
 for(const [price,due] of [[3000,3420],[6000,6421],[10000,10452],[12000,12420],[15000,15942],[20000,20842],[26000,26415],[37000,37512],[39000,39845],[50000,50642],[17500,17500]]){
  ctx.render('qris',price);
  assert.ok(container.innerHTML.includes('svg class="qris-image"'),'missing matrix for '+price);
  assert.ok(container.innerHTML.includes(due.toLocaleString('id-ID')));
 }
 for(const method of ['gopay','dana','bsi']){
  ctx.render(method,10000);
  assert.ok(/>[0-9-]{9,18}<\/div>/.test(container.innerHTML));
  assert.ok(/<strong>[^<>]+<\/strong>/.test(container.innerHTML));
 }
});

test('legacy routes closed only after cutover, off switch blocks V3',async()=>{
 for(const path of ['/api/shop','/api/db','/api/customer-login','/api/recovery-reset']){
  const response=await middleware({request:new Request(origin+path,{method:'POST'}),env});
  assert.equal(response.status,410);
 }
 const off=await onRequest({request:new Request(origin+'/api/v3'),env:{MP_V3:'false'}});
 assert.equal(off.status,503);
});

test('last unit, expired reservation, disabled method and changed amount',async t=>{
 t.mock.method(globalThis,'fetch',transport);
 const previous=env.TRANSACTION_HOLD;
 env.TRANSACTION_HOLD="false";
 t.after(()=>{env.TRANSACTION_HOLD=previous;db.exec('UPDATE v3_methods SET enabled=1')});
 const creds={email:'stock@example.invalid',name:'Stock test',wa:'08123456789',password:crypto.randomUUID()};
 await call('register',creds);
 const {cookie}=await call('login',creds);
 db.exec("INSERT INTO products VALUES('last','Final unit',10000,1,1,NULL,'direct')");
 const buy={product:'last',key:crypto.randomUUID(),method:'dana',price:10000};
 const first=await call('buy',buy,cookie);
 await call('buy',{...buy,key:crypto.randomUUID()},cookie,409);
 db.prepare('UPDATE v3_orders SET expires=1 WHERE id=?').run(first.id);
 assert.equal((await call('order',{id:first.id},cookie)).state,'expired');
 await call('method',{id:first.id,method:'qris'},cookie,409);
 db.exec("UPDATE v3_methods SET enabled=0 WHERE id='bsi'");
 await call('buy',{...buy,key:crypto.randomUUID(),method:'bsi'},cookie,409);
 const {id}=await call('buy',{...buy,key:crypto.randomUUID()},cookie);
 await call('method',{id,method:'bsi'},cookie,409);
 const updated=await call('method',{id,method:'qris'},cookie);
 assert.equal(updated.amount,10452);
 assert.ok(updated.serverTime>=updated.created && updated.serverTime<updated.expires);
 const photo='data:image/jpeg;base64,'+Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(110),Buffer.from([255,217])]).toString('base64');
 await call('proof',{id,method:'qris',amount:10000,photo},cookie,409);
 await call('proof',{id,method:'dana',amount:10000,photo},cookie,409);
 await call('proof',{id,method:'qris',amount:10452,photo},cookie);
});

test('catalog keeps unavailable variants visible without offering checkout',async t=>{
 const {onRequest:catalog}=await import('../functions/api/recovery-catalog.js');
 const {readFileSync}=await import('node:fs');
 const detail=readFileSync(new URL('../detail-produk.html',import.meta.url),'utf8');
 assert.ok(!detail.includes('/shop/buy.js'));
 const rows=[['group',null,'collection'],['active','group','direct'],['orphan','offline','direct'],['empty',null,'collection']].map(([id,parent,kind])=>
  [id,id,null,null,kind,10000,3,parent,null,null,null,0,null,null,null,kind,null,null,null,null,null].map(value=>({value,type:value==null?'null':'text'})));
 t.mock.method(globalThis,'fetch',async()=>Response.json({results:[{response:{result:{rows}}}]}));
 const response=await catalog({env:{...env,TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io'},request:new Request(origin+'/api/recovery-catalog')});
 assert.equal(response.status,200);
 const {products}=await response.json();
 assert.deepEqual(products.map(p=>p.stock),[3,3,0,0]);
 assert.equal(products[2].unavailable,true);
});

test('browser KDF and Worker verification, password change revokes sessions',async t=>{
 t.mock.method(globalThis,'fetch',transport);
 const email='rotate@example.invalid', password=crypto.randomUUID();
 const credential=await kdf(email,password);
 assert.equal(await kdf(' '+email.toUpperCase(),password),credential);
 assert.notEqual(await kdf('alt@example.invalid',password),credential);
 await assert.rejects(kdf(email,'short'));
 await call('register',{email,name:'Uji',wa:'08111222333',credential});
 const stored=db.prepare('SELECT password FROM v3_users WHERE email=?').get(email);
 assert.notEqual(stored.password,credential);
 const session=await call('login',{email,credential});
 const newCredential=await kdf(email,crypto.randomUUID());
 await call('password',{credential,newCredential},session.cookie);
 await call('me',{},session.cookie,401);
 await call('login',{email,credential},'',401);
 await call('login',{email,credential:newCredential});
});

test('V3.2 wallet, vouchers, reward delivery, isolated team access and hold',async t=>{
 db.exec('DELETE FROM v3_limits'); // Reset the shared in-memory fixture only.
 t.mock.method(globalThis,'fetch',transport);
 const admin=adminCookie(await createAdminToken(env,'owner')).split(';')[0];
 const email='member32@example.invalid',credentials={email,password:crypto.randomUUID(),wa:'081222222222',name:'Member'};
 await call('register',credentials);
 const {cookie}=await call('login',credentials);
 const {member}=await call('summary',{},cookie);
 const id=member.id,key=crypto.randomUUID();
 assert.equal((await call('me',{},cookie)).user.wallet,0);
 await call('admin.wallet',{id,key,value:1000},cookie,403);
 env.TRANSACTION_HOLD='true';
 try{
  await call('admin.wallet',{id,key,value:1000},admin,503);
  await call('methods',{},cookie,503);
  await call('voucher',{code:crypto.randomUUID()},cookie,503);
 }finally{env.TRANSACTION_HOLD='false'}
 await call('admin.wallet',{id,key,value:1000},admin);
 await call('admin.wallet',{id,key,value:1000},admin,409);
 await call('admin.wallet',{id,key:crypto.randomUUID(),value:-1001},admin,409);
 assert.equal((await call('me',{},cookie)).user.wallet,1000);
 const code=crypto.randomUUID(),reward=crypto.randomUUID();
 await call('admin.newVoucher',{id:reward,code,name:'Bonus',value:60,days:1},admin);
 await call('voucher',{code},cookie);
 await call('voucher',{code},cookie,409);
 assert.equal((await call('summary',{},cookie)).member.points,60);
 await call('admin.newReward',{id:reward,name:'Tes',value:20},admin);
 await call('redeem',{id:reward,key,cost:20},cookie);
 await call('admin.deliver',{id:'redeem:'+key},admin);
 await call('admin.deliver',{id:'redeem:'+key},admin,409);
 const me=await call('me',{},cookie);
 assert.ok(me.redemptions[0].delivered);
 assert.equal(me.user.points,40);
 await call('join',{email},cookie,404);
 const {id:purchase}=await call('buy',{product:'p',price:10000,method:'dana',key},cookie);
 await call('admin.join',{id:purchase,days:3},admin,409);
 db.prepare("UPDATE v3_orders SET state='review' WHERE id=?").run(purchase);
 await call('admin.review',{id:purchase,state:'paid'},admin);
 t.after(()=>{delete env.MP_V3_CANVA_PRODUCT_IDS;delete env.MP_V3_CANVA_INVITE});
 await call('admin.join',{id:purchase,days:3},admin,409);
 env.MP_V3_CANVA_PRODUCT_IDS='p2';
 await call('admin.join',{id:purchase,days:3},admin,409);
 env.MP_V3_CANVA_PRODUCT_IDS='p2, p';
 await call('admin.join',{id:purchase,days:3},admin);
 await call('admin.join',{id:purchase,days:3},admin,409);
 await call('join',{email:'other@example.invalid'},cookie,403);
 assert.equal((await call('join',{email},cookie)).days,3);
 await call('invite',{email},cookie,503);
 env.MP_V3_CANVA_INVITE='https://www.canva.com/brand/join?token=';
 await call('invite',{email},cookie,503);
 env.MP_V3_CANVA_INVITE+=crypto.randomUUID();
 assert.equal((await call('invite',{email},cookie)).url,env.MP_V3_CANVA_INVITE);
 env.MP_V3_CANVA_PRODUCT_IDS='p2';
 await call('invite',{email},cookie,404);
 env.MP_V3_CANVA_PRODUCT_IDS='p';
 db.prepare('UPDATE v32_team SET expires=0 WHERE purchase=?').run(purchase);
 await call('invite',{email},cookie,403);
 db.prepare('UPDATE v32_team SET expires=? WHERE purchase=?').run(Date.now()+60000,purchase);
 await call('admin.revokeJoin',{id:purchase},cookie,403);
 await call('admin.revokeJoin',{id:purchase},admin);
 await call('admin.revokeJoin',{id:purchase},admin,409);
 await call('invite',{email},cookie,404);
 await call('admin.join',{id:purchase,days:3},admin,409);
 for(const section of ['settings','products','methods','redemptions','history','users','orders','vouchers','rewards']){
  const list=await call('admin.list',{section},admin);
  assert.ok(Array.isArray(list[section]));
 }
});

test('SQLite backup restores schema and ledger in a separate database',async()=>{
 const {backup,DatabaseSync}=await import('node:sqlite');
 const {mkdtempSync,rmSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const folder=mkdtempSync(tmpdir()+'/mp32-'),path=folder+'/synthetic.sqlite';
 try{
  await backup(db,path);
  const copy=new DatabaseSync(path,{readOnly:true});
  try{
   assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
   assert.deepEqual(copy.prepare('PRAGMA foreign_key_check').all(),[]);
   const tables=db.prepare("SELECT name FROM sqlite_master WHERE type IN ('table','trigger') ORDER BY name").all();
   for(const {name} of tables.filter(t=>t.name.startsWith('v3'))){
    const sql=db.prepare('SELECT sql,type FROM sqlite_master WHERE name=?').get(name);
    assert.deepEqual(copy.prepare('SELECT sql,type FROM sqlite_master WHERE name=?').get(name),sql);
    if(sql.type==='table')assert.deepEqual(copy.prepare('SELECT * FROM '+name).all(),db.prepare('SELECT * FROM '+name).all());
   }
  }finally{copy.close()}
 }finally{rmSync(folder,{recursive:true})}
});
