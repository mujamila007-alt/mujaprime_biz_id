import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import {validateEdit,onRequest} from '../functions/api/recovery-product-save.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
const origin='https://mujaprime-biz-id.pages.dev';
const env={AUTH_SECRET:'test-only-secret-at-least-24-characters'};
const good={id:'p1',name:'Product',price:100,stock:2};
test('strict field allowlist and numeric validation',()=>{assert.deepEqual(validateEdit(good),good);for(const v of [{...good,points:1},{...good,price:-1},{...good,stock:1.2},{...good,id:"x' OR 1=1"},{...good,name:'<img>'}])assert.throws(()=>validateEdit(v));});
test('origin, auth and disabled flag fail closed',async()=>{const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];const run=(headers)=>onRequest({request:new Request(origin+'/api/recovery-product-save',{method:'POST',headers,body:JSON.stringify(good)}),env});assert.equal((await run({Origin:'https://evil.example','X-MP-Admin-Edit':'1',Cookie:cookie})).status,403);assert.equal((await run({Origin:origin,'X-MP-Admin-Edit':'1'})).status,401);assert.equal((await run({Origin:origin,'X-MP-Admin-Edit':'1',Cookie:cookie})).status,503);});

test('mock transport: only parameterized product update, no customer writes',async()=>{
 const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];
 const enabled={...env,MP_ADMIN_PRODUCT_WRITE_ENABLED:'true',TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'fake-test-token'};
 const original=globalThis.fetch;let calls=0;const db=new DatabaseSync(':memory:');db.exec("CREATE TABLE products(id TEXT PRIMARY KEY,name TEXT,price INTEGER CHECK(price>=0),stock INTEGER CHECK(stock>=0)); INSERT INTO products VALUES('p1','Old',50,1),('p2','Other',20,3); CREATE TABLE users(points INTEGER); INSERT INTO users VALUES(99);");
 try{
 globalThis.fetch=async(url,options)=>{calls++;assert.equal(url,'https://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io/v2/pipeline');const q=JSON.parse(options.body).requests;assert.equal(q.length,2);if(q[0].stmt.sql==='SELECT name,price,stock FROM products WHERE id=?'){const row=db.prepare(q[0].stmt.sql).get(q[0].stmt.args[0].value);return Response.json({results:[{type:'ok',response:{result:{rows:[[row.name,row.price,row.stock].map(value=>({value:String(value)}))]}}},{type:'ok'}]});}assert.equal(q[0].stmt.sql,'UPDATE products SET name=?,price=?,stock=? WHERE id=? RETURNING id');assert.equal(q[1].type,'close');const [name,price,stock,id]=q[0].stmt.args.map(a=>a.value);assert.equal(id,'p1');const rows=db.prepare(q[0].stmt.sql).all(name,Number(price),Number(stock),id);return Response.json({results:[{type:'ok',response:{result:{rows:rows.map(r=>[{value:r.id}])}}},{type:'ok'}]});};
 const run=(v)=>onRequest({request:new Request(origin+'/api/recovery-product-save',{method:'POST',headers:{Origin:origin,'X-MP-Admin-Edit':'1',Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(v)}),env:enabled});
 assert.equal((await run({...good,price:-1})).status,400);assert.equal(calls,0);assert.equal((await run(good)).status,200);assert.deepEqual({...db.prepare('SELECT * FROM products WHERE id=?').get('p1')},good);assert.equal(db.prepare('SELECT points FROM users').get().points,99);assert.equal(db.prepare('SELECT price FROM products WHERE id=?').get('p2').price,20);assert.throws(()=>db.prepare('UPDATE products SET name=?,price=?,stock=? WHERE id=?').run('Bad',-1,9,'p1'));assert.equal(db.prepare('SELECT name FROM products WHERE id=?').get('p1').name,'Product');assert.equal(calls,2);
 }finally{globalThis.fetch=original;db.close();}
});
