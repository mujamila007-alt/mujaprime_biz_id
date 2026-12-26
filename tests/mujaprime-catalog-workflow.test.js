import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createStatements} from '../functions/_admin-product-create.js';
import {metadataStatements} from '../functions/_admin-metadata-patch.js';
import {onRequest as catalog} from '../functions/api/recovery-catalog.js';
import {onRequest as create} from '../functions/api/recovery-product-create.js';
import {onRequest as metadata} from '../functions/api/recovery-product-metadata.js';
import {onRequest as save} from '../functions/api/recovery-product-save.js';
import {onRequest as hold} from '../functions/api/_middleware.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const origin='https://www.mujaprime.biz.id';
const env={AUTH_SECRET:'fake-local-test-secret-at-least-24',TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'fake-local-test'};
const id='mp_'+'a'.repeat(32),child='mp_'+'b'.repeat(32),bad='mp_'+'c'.repeat(32);
const schema=`CREATE TABLE products(id TEXT PRIMARY KEY,name TEXT,kind TEXT,price INTEGER,stock INTEGER,active INTEGER,parent TEXT,category TEXT,description TEXT,duration TEXT,terms TEXT,image TEXT);
CREATE TABLE categories(id TEXT PRIMARY KEY,name TEXT UNIQUE,position INTEGER);CREATE TABLE catalog_details(product TEXT PRIMARY KEY,position INTEGER,sold INTEGER,reward INTEGER,public_fields TEXT,category_id TEXT,old_price INTEGER,discount INTEGER,public_image TEXT);
CREATE TABLE users(points INTEGER);INSERT INTO users VALUES(99);CREATE TABLE orders(amount INTEGER);INSERT INTO orders VALUES(500);`;
function apply(db,statements){db.exec('BEGIN IMMEDIATE');try{for(const s of statements)db.prepare(s.sql).all(...s.args);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
test('video workflow: draft root, set method, create linked draft, publish, convert, preserve historical data',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(schema);const original=globalThis.fetch;
 try{
  const root={name:'Root',price:20000,stock:1,patch:{category:'Produk',groupName:'Umum',oldPrice:60000}};
  apply(db,createStatements(id,root,'a'.repeat(64)));
  assert.equal(db.prepare('SELECT active FROM products WHERE id=?').get(id).active,0);
  const item={name:'Item',price:30000,stock:1,parent:id,patch:{poinReward:1000,order:2,redirectPage:'status-whatsapp',demoUrl:'/panduan-ai-whatsapp/'}};
  assert.throws(()=>apply(db,createStatements(child,item)));
  apply(db,metadataStatements(id,{active:1,productType:'collection2',guideUrl:'/panduan-backup-restore/',redirectPage:'status-whatsapp-admin2'}));
  apply(db,createStatements(child,item,'b'.repeat(64)));
  assert.equal(db.prepare('SELECT parent FROM products WHERE id=?').get(child).parent,id);
  assert.equal(db.prepare('SELECT active FROM products WHERE id=?').get(child).active,0);
  assert.throws(()=>apply(db,createStatements(bad,{...item,parent:child})));
  assert.throws(()=>apply(db,metadataStatements(child,{productType:'collection'})));
  assert.throws(()=>metadataStatements(id,{redirectPage:'https://evil.example'}));
  assert.throws(()=>metadataStatements(id,{guideUrl:'//evil.example'}));
  assert.throws(()=>metadataStatements(child,{demoUrl:'javascript:alert(1)'}));
  const cell=v=>v==null?{type:'null'}:typeof v==='number'?{type:'integer',value:String(v)}:{type:'text',value:String(v)};
  globalThis.fetch=async(url,options)=>{const q=JSON.parse(options.body).requests[0].stmt;const stmt=db.prepare(q.sql);stmt.setReturnArrays(true);return Response.json({results:[{type:'ok',response:{result:{rows:stmt.all(...q.args.map(a=>a.value)).map(r=>r.map(cell))}}},{type:'ok'}]});};
  const readCatalog=async()=>{const r=await catalog({request:new Request(origin+'/api/recovery-catalog'),env});assert.equal(r.status,200);const d=await r.json();assert.equal(d.checkoutEnabled,false);return d.products;};
  assert.deepEqual((await readCatalog()).map(p=>p.id),[id]);
  apply(db,metadataStatements(child,{name:'Item updated',price:31000,stock:0,active:1}));
  let rows=await readCatalog();assert.equal(rows.length,2);assert.equal(rows.find(r=>r.id===child).price,31000);assert.equal(rows.find(r=>r.id===child).poinReward,1000);assert.equal(rows.find(r=>r.id===child).demoUrl,'/panduan-ai-whatsapp/');
  apply(db,metadataStatements(id,{productType:'direct'}));assert.deepEqual((await readCatalog()).map(p=>p.id),[id]);
  apply(db,metadataStatements(id,{productType:'collection',active:0}));assert.equal((await catalog({request:new Request(origin+'/api/recovery-catalog'),env})).status,503);
  apply(db,metadataStatements(id,{active:1}));assert.equal((await readCatalog()).length,2);
  assert.equal(db.prepare('SELECT points FROM users').get().points,99);assert.equal(db.prepare('SELECT amount FROM orders').get().amount,500);assert.equal(db.prepare('SELECT count(*) n FROM products').get().n,2);
 }finally{globalThis.fetch=original;db.close();}
});
test('canonical admin origin is supported but cannot bypass write or checkout hold',async()=>{
 const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];
 const req=(path,body,host=origin,requestOrigin=host,auth=cookie)=>new Request(host+path,{method:'POST',headers:{Origin:requestOrigin,Cookie:auth,'X-MP-Admin-Edit':'1','X-MP-Create-Key':'a'.repeat(32),'Content-Type':'application/json'},body:JSON.stringify(body)});
 for(const [handler,path,body] of [[create,'/api/recovery-product-create',{name:'Item',price:1,stock:1,parent:id,patch:{}}],[metadata,'/api/recovery-product-metadata',{id,patch:{price:2}}],[save,'/api/recovery-product-save',{id,name:'Root',price:1,stock:1}]]){
  assert.equal((await handler({request:req(path,body),env})).status,503);
  assert.equal((await handler({request:req(path,body,origin,origin,''),env})).status,401);
  assert.equal((await handler({request:req(path,body,origin,'https://evil.example'),env})).status,403);
  assert.equal((await hold({request:req(path,body),env,next:()=>{throw Error('write bypass')}})).status,503);
 }
 assert.equal((await metadata({request:req('/api/recovery-product-metadata',{id,patch:{price:2}}),env:{...env,MP_ADMIN_METADATA_WRITE_ENABLED:'true'}})).status,503);
 assert.equal((await hold({request:req('/api/checkout',{}),env:{...env,MP_ADMIN_METADATA_WRITE_ENABLED:'true',MP_ADMIN_PRODUCT_CREATE_ENABLED:'true',MP_ADMIN_PRODUCT_WRITE_ENABLED:'true'},next:()=>{throw Error('checkout bypass')}})).status,503);
});
test('admin collection and all storefront routes share parent relationships and compile',()=>{
 const admin=read('admin.html'),section=admin.slice(admin.indexOf('let allCollectionItems=[]'),admin.indexOf('function toggleCollectionImageMethod'));
 assert.match(section,/\/api\/recovery-products-admin/);assert.doesNotMatch(section,/db\.collection|firebase\.firestore/);assert.match(section,/p\.parent===groupId/);assert.match(section,/parent:parentId/);
 assert.match(read('index.html'),/collection2' \? '\/list-produk-2\.html\?group='/);
 assert.match(read('semua-produk/index.html'),/const roots=data\.products\.filter\(p=>!p\.parent\)/);
 for(const page of ['admin.html','index.html','semua-produk/index.html','detail-produk.html','list-produk.html','list-produk-2.html']){
  const html=read(page);for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
   if(/\b(?:src|type)\s*=/.test(m[1]))continue;
   assert.doesNotThrow(()=>new vm.Script(m[2],{filename:page}),page);
  }
 }
});

test('collection selector and table use Turso and disable held creation',async()=>{
 class Element{
  constructor(){this.children=[];this.value='';this.disabled=false;this.textContent='';}
  replaceChildren(...xs){this.children=xs;this.value=xs[0]?.value||'';}
  add(x){this.children.push(x);}
  append(x){this.children.push(x);}
  insertRow(){const x=new Element();this.children.push(x);return x;}
  insertCell(){const x=new Element();this.children.push(x);return x;}
 }
 const elements=Object.fromEntries(['collectionGroupSelect','mpAddCollectionItem','collectionItemsTableBody'].map(id=>[id,new Element()]));
 const rows=[{id:'root',name:'Collection root',active:1,productType:'collection'},{id:'guide',name:'List 2 root',active:1,productType:'collection2'},{id:'direct',name:'Direct root',active:1,productType:'direct'},{id:'child',name:'Child',parent:'root',active:1,stock:0,price:20,poinReward:7,productType:'direct'},{id:'other',name:'Other child',parent:'guide',active:1,price:99}];
 let enabled=false,requests=0;
 const context=vm.createContext({document:{getElementById:id=>elements[id],createElement:()=>new Element()},Option:class{constructor(text,value){this.text=text;this.value=value;}},fetch:async(url,options)=>{requests++;assert.equal(url,'/api/recovery-products-admin');assert.equal(options.credentials,'same-origin');return {ok:true,json:async()=>({ok:true,products:rows,createEnabled:enabled,writeEnabled:enabled})}},AbortSignal});
 const admin=read('admin.html');const code=admin.slice(admin.indexOf('let allCollectionItems=[]'),admin.indexOf('function toggleCollectionImageMethod'));
 vm.runInContext(code,context);
 await vm.runInContext('loadCollectionGroups()',context);
 assert.deepEqual(elements.collectionGroupSelect.children.map(p=>p.value),['','root','guide']);
 elements.collectionGroupSelect.value='root';vm.runInContext('loadCollectionItems()',context);
 assert.equal(elements.mpAddCollectionItem.disabled,true);
 assert.equal(elements.collectionItemsTableBody.children.length,1);
 assert.equal(elements.collectionItemsTableBody.children[0].children[1].textContent,'Child');
 assert.equal(elements.collectionItemsTableBody.children[0].children[4].textContent,'0');
 assert.equal(elements.collectionItemsTableBody.children[0].children[9].children[0].textContent,'Detail');
 enabled=true;await vm.runInContext('loadCollectionGroups()',context);
 assert.equal(elements.collectionGroupSelect.value,'root');assert.equal(elements.mpAddCollectionItem.disabled,false);assert.equal(requests,2);
});

test('creation HTTP readback binds parent and payload; repeated keys cannot silently replace a draft',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(schema);apply(db,createStatements(id,{name:'Root',price:100,stock:1,patch:{productType:'collection'}}));
 const enabled={...env,MP_ADMIN_PRODUCT_CREATE_ENABLED:'true'},cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0],original=globalThis.fetch;
 const arg=a=>a.type==='integer'||a.type==='float'?Number(a.value):a.type==='null'?null:a.value;
 const cell=v=>v==null?{type:'null'}:typeof v==='number'?{type:'integer',value:String(v)}:{type:'text',value:String(v)};
 const stmt=s=>{const q=db.prepare(s.sql);q.setReturnArrays(true);return {rows:q.all(...(s.args||[]).map(arg)).map(r=>r.map(cell))};};
 try{
  globalThis.fetch=async(url,options)=>{
   assert.equal(url,'https://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io/v2/pipeline');
   const q=JSON.parse(options.body).requests[0];
   if(q.type==='execute')return Response.json({results:[{type:'ok',response:{result:stmt(q.stmt)}},{type:'ok'}]});
   const steps=q.batch.steps,step_results=[],step_errors=[];
   const condition=c=>!c||c.type==='ok'&&!!step_results[c.step]||c.type==='not'&&!condition(c.cond)||c.type==='and'&&c.conds.every(condition);
   for(const step of steps){if(!condition(step.condition)){step_results.push(null);step_errors.push(null);continue;}try{step_results.push(stmt(step.stmt));step_errors.push(null);}catch{step_results.push(null);step_errors.push({message:'rejected'});}}
   return Response.json({results:[{type:'ok',response:{result:{step_results,step_errors}}},{type:'ok'}]});
  };
  const item={name:'Child',price:200,stock:1,parent:id,patch:{poinReward:5}};
  const run=(body,e=enabled)=>create({request:new Request(origin+'/api/recovery-product-create',{method:'POST',headers:{Origin:origin,Cookie:cookie,'X-MP-Admin-Edit':'1','X-MP-Create-Key':'b'.repeat(32),'Content-Type':'application/json'},body:JSON.stringify(body)}),env:e});
  assert.equal((await run(item)).status,200);assert.equal((await run(item)).status,200);
  assert.equal((await run({...item,patch:{poinReward:999}})).status,503);
  assert.equal(db.prepare('SELECT reward FROM catalog_details WHERE product=?').get(child).reward,5);
  assert.equal(db.prepare('SELECT count(*) n FROM products').get().n,2);
  assert.equal((await run(item,{...enabled,TURSO_DATABASE_URL:'libsql://evil.example'})).status,503);
 }finally{globalThis.fetch=original;db.close();}
});
