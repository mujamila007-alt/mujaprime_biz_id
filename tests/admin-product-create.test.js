import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createStatements} from '../functions/_admin-product-create.js';
test('create product atomically and reject duplicate ID',()=>{
 const db=new DatabaseSync(':memory:');
 try{
 db.exec("CREATE TABLE products(id TEXT PRIMARY KEY,name TEXT,kind TEXT,price INTEGER,stock INTEGER,active INTEGER,category TEXT,description TEXT);CREATE TABLE categories(id TEXT PRIMARY KEY,name TEXT UNIQUE,position INTEGER);CREATE TABLE catalog_details(product TEXT PRIMARY KEY,position INTEGER,sold INTEGER,reward INTEGER,public_fields TEXT,category_id TEXT,old_price INTEGER,discount INTEGER,public_image TEXT);CREATE TABLE users(points INTEGER);INSERT INTO users VALUES(99)");
 const id='mp_'+'a'.repeat(32),v={name:'Test',price:100,stock:2,patch:{category:'New',description:'Example'}};
 const apply=()=>{db.exec('BEGIN IMMEDIATE');try{for(const s of createStatements(id,v))db.prepare(s.sql).all(...s.args);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}};
 apply();assert.equal(db.prepare('SELECT active FROM products').get().active,0);assert.equal(db.prepare('SELECT count(*) n FROM catalog_details').get().n,1);assert.throws(apply);assert.equal(db.prepare('SELECT count(*) n FROM products').get().n,1);assert.equal(db.prepare('SELECT points FROM users').get().points,99);assert.throws(()=>createStatements(id,{...v,patch:{points:99}}));
 }finally{db.close();}
});

import {onRequest} from '../functions/api/recovery-product-create.js';
import {onRequest as middleware} from '../functions/api/_middleware.js';
import {createAdminToken,adminCookie} from '../functions/_admin-auth.js';
test('creation authorization and hold',async()=>{
 const origin='https://mujaprime-biz-id.pages.dev',env={AUTH_SECRET:'test-only-secret-at-least-24-characters'};
 const cookie=adminCookie(await createAdminToken(env,'admin')).split(';')[0];
 const headers={Origin:origin,'X-MP-Admin-Edit':'1','X-MP-Create-Key':'a'.repeat(32),Cookie:cookie,'Content-Type':'application/json'};
 const request=(h,path='/api/recovery-product-create')=>new Request(origin+path,{method:'POST',headers:h,body:JSON.stringify({name:'Test',price:100,stock:1,patch:{points:99}})});
 assert.equal((await onRequest({request:request({...headers,Origin:'https://evil.example'}),env})).status,403);
 assert.equal((await onRequest({request:request({...headers,Cookie:''}),env})).status,401);
 assert.equal((await onRequest({request:request(headers),env})).status,503);
 const enabled={...env,MP_ADMIN_PRODUCT_CREATE_ENABLED:'true'};
 assert.equal((await onRequest({request:request(headers),env:enabled})).status,400);
 const next=()=>new Response('ok');
 assert.equal((await middleware({request:request(headers),env,next})).status,503);
 assert.equal((await middleware({request:request(headers),env:enabled,next})).status,200);
 assert.equal((await middleware({request:request(headers,'/api/checkout'),env:enabled,next})).status,503);
});
