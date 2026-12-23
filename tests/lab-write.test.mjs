import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {writePlan} from '../lab/write-plan.mjs';
function setup(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(readFileSync(new URL('../turso-schema.sql',import.meta.url),'utf8'));
  db.exec("INSERT INTO muja_collections(name) VALUES('products')");
  const write=(...ops)=>{const {sql,args}=writePlan(ops);return db.prepare(sql).all(...args)};
  const read=()=>db.prepare('SELECT document_id,data,version FROM muja_documents ORDER BY document_id').all();
  return {write,read,db};
}
const a={type:'add',collection:'products',id:'a',expectedVersion:0,data:{active:true,price:5}};
const b={...a,id:'b'};
const update={...a,type:'update',expectedVersion:1,data:{price:0,active:false,note:null}};
test('insert and replace with exact revision, replay cannot double apply',t=>{
  const {write,read}=setup(t);
  assert.equal(write(a).length,1);
  assert.equal(write(a).length,0);
  assert.equal(write(update)[0].version,2);
  assert.equal(write(update).length,0);
  assert.deepEqual(JSON.parse(read()[0].data),update.data);
  assert.equal(write({...a,type:'set',expectedVersion:2})[0].version,3);
});
test('mixed insert and replacement succeed together',t=>{
  const {write,read}=setup(t);
  write(a);
  assert.equal(write(update,b).length,2);
  assert.deepEqual(read().map(x=>x.version),[2,1]);
});
test('stale, missing or unregistered member blocks every row',t=>{
  const {write,read}=setup(t);
  write(a);
  const before=read();
  for(const op of [a,{...update,id:'x'},{...a,collection:'orders'}]){
    assert.equal(write(b,op).length,0);
    assert.deepEqual(read(),before);
  }
});
test('statement rolls back even when second row throws',t=>{
  const {write,read,db}=setup(t);
  db.exec("CREATE TRIGGER stop_b BEFORE INSERT ON muja_documents WHEN NEW.document_id='b' BEGIN SELECT RAISE(ABORT,'fixture'); END");
  assert.throws(()=>write(a,b),/fixture/);
  assert.deepEqual(read(),[]);
});
test('reject deletes, partial merges, duplicate keys and missing revision',()=>{
  for(const ops of [[],[a,a],[{...a,type:'delete'}],[{...a,merge:true}],[{...a,expectedVersion:null}],Array(501).fill(a)])
    assert.throws(()=>writePlan(ops));
});
