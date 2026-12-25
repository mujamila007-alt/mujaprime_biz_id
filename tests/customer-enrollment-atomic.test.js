import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {onRequest as gate} from '../functions/api/_middleware.js';

test('registration stays held, proposed enrollment never links a legacy email or transfers balances',async()=>{
 const request=new Request('https://www.mujaprime.biz.id/api/customer-enroll',{method:'POST',headers:{Origin:'https://www.mujaprime.biz.id'}});
 assert.equal((await gate({request,env:{MP_CUSTOMER_ENROLLMENT_ENABLED:'true'},next:()=>assert.fail()})).status,503);
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT,email TEXT,active INTEGER,points INTEGER,balance INTEGER);
   CREATE TABLE identities(provider TEXT,subject TEXT,user_id TEXT,UNIQUE(provider,subject));
   INSERT INTO users VALUES('legacy','Sample',' Old@Example.invalid ',1,25,50);`);
  db.exec(readFileSync(new URL('../operations/customer-enrollment.sql',import.meta.url),'utf8'));
  const enroll=db.prepare('INSERT INTO customer_enrollments(uid,email,name) VALUES(?,?,?)');
  assert.throws(()=>enroll.run('first','old@example.invalid','Sample'),/ACCOUNT_REVIEW_REQUIRED/);
  enroll.run('first','new@example.invalid','New');
  assert.throws(()=>enroll.run('first','second@example.invalid','Sample'));
  assert.throws(()=>enroll.run('other','new@example.invalid','Sample'));
  db.exec("CREATE TRIGGER reject_identity BEFORE INSERT ON identities BEGIN SELECT RAISE(ABORT,'test rejection'); END");
  assert.throws(()=>enroll.run('other','next@example.invalid','Sample'),/test rejection/);
  assert.deepEqual(db.prepare('SELECT active,points,balance FROM users ORDER BY id').all().map(Object.values),[[0,0,0],[1,25,50]]);
  assert.equal(db.prepare('SELECT count(*) n FROM customer_enrollments').get().n,1);
 }finally{db.close();}
});
