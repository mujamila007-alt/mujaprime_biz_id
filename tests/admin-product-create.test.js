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
