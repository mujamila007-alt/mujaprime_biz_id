import test from 'node:test';
import assert from 'node:assert/strict';
import {authenticateLegacyPassword} from '../functions/_legacy-login.js';
import {cleanupExpiredLoginLimits} from '../functions/_legacy-rate-limit.js';
import {DatabaseSync} from 'node:sqlite';
test('login disabled by default, no database access',async()=>{
 let touched=false;const DB={prepare(){touched=true;throw Error();}};
 assert.equal(await authenticateLegacyPassword({DB},null,'test@example.com','synthetic-password'),null);
 assert.equal(touched,false);
});
test('cleanup only deletes expired rows in bounded batches',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec('CREATE TABLE muja_login_rate(ip_key TEXT PRIMARY KEY,window_id INTEGER,attempts INTEGER)');
 const insert=sql.prepare('INSERT INTO muja_login_rate VALUES(?,?,1)');
 for(let i=0;i<501;i++)insert.run(String(i),0);
 insert.run('fresh',2000);
 const db={prepare:q=>({bind:(...a)=>({run:async()=>sql.prepare(q).run(...a)})})};
 await cleanupExpiredLoginLimits(db,2000*60000);
 assert.equal(sql.prepare('SELECT count(*) n FROM muja_login_rate').get().n,2);
 assert.equal(sql.prepare("SELECT count(*) n FROM muja_login_rate WHERE ip_key='fresh'").get().n,1);
 }finally{sql.close();}
});
