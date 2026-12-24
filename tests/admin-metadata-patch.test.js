import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {metadataStatements,metadataBatch} from '../functions/_admin-metadata-patch.js';
test('atomic metadata patch preserves unrelated data and rolls back',()=>{
 const db=new DatabaseSync(':memory:');
 try{
 db.exec("CREATE TABLE products(id TEXT PRIMARY KEY,category TEXT,description TEXT,active INTEGER,kind TEXT);CREATE TABLE categories(id TEXT PRIMARY KEY,name TEXT UNIQUE,position INTEGER);CREATE TABLE catalog_details(product TEXT PRIMARY KEY,category_id TEXT,old_price INTEGER,discount INTEGER CHECK(discount<=100),reward INTEGER,public_image TEXT,public_fields TEXT);CREATE TABLE users(points INTEGER);INSERT INTO users VALUES(99);INSERT INTO products VALUES('p1','Old','Old',1,'direct');INSERT INTO catalog_details VALUES('p1',NULL,100,0,2,NULL,'{\"original\":42}');");
 const apply=(patch,fail=false)=>{db.exec('BEGIN IMMEDIATE');try{for(const s of metadataStatements('p1',patch))db.prepare(s.sql).all(...s.args);if(fail)db.exec("UPDATE catalog_details SET discount=101");db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}};
 apply({category:'New',rating:4.5,discount:10,description:'Updated'});
 assert.equal(db.prepare('SELECT category FROM products').get().category,'New');
 assert.equal(db.prepare('SELECT c.name FROM categories c JOIN catalog_details d ON c.id=d.category_id').get().name,'New');
 assert.deepEqual(JSON.parse(db.prepare('SELECT public_fields FROM catalog_details').get().public_fields),{original:42,rating:4.5});
 assert.throws(()=>apply({category:'Rollback',description:'Bad'},true));
 assert.equal(db.prepare('SELECT description FROM products').get().description,'Updated');
 assert.equal(db.prepare("SELECT count(*) AS n FROM categories WHERE name='Rollback'").get().n,0);
 assert.equal(db.prepare('SELECT points FROM users').get().points,99);
 assert.throws(()=>metadataStatements('p1',{points:100}));assert.throws(()=>metadataStatements('p1',{image:'data:image/png;base64,AAAA'}));
 const b=metadataBatch('p1',{discount:10});assert.equal(b.steps[b.commit].stmt.sql,'COMMIT');assert.equal(b.steps.at(-1).stmt.sql,'ROLLBACK');
 }finally{db.close();}
});
