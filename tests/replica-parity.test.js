import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyReplicaParity} from '../api/_replica-parity.js';
const db=(collections)=>({collection(name){return {limit(n){return {async get(){const docs=Object.entries(collections[name]||{}).slice(0,n).map(([id,value])=>({id,data:()=>value}));return {size:docs.length,docs};}};}};}});
const verify=(left,right,extra={})=>verifyReplicaParity({primary:db(left),temporary:db(right),collections:['products','orders'],maxDocuments:20,normalize:x=>x,requiredNonEmpty:['products'],...extra});
test('matching IDs and contents establish parity',async()=>{
  const data={products:{p:{price:1000}},orders:{o:{paid:true}}};
  const result=await verify(data,data);
  assert.equal(result.verified,true);assert.equal(result.primaryTotal,2);
});
test('matching counts alone cannot establish parity',async()=>{
  const result=await verify({products:{p:{price:1000}}},{products:{q:{price:1000}}});
  assert.equal(result.verified,false);assert.equal(result.mismatches[0].primaryOnly,1);
  assert.equal(result.mismatches[0].temporaryOnly,1);
});
test('different document values prevent activation',async()=>{
  const result=await verify({products:{p:{price:1000}}},{products:{p:{price:5000}}});
  assert.equal(result.verified,false);assert.equal(result.mismatches[0].different,1);
});
test('empty catalog cannot activate failover',async()=>{
  const result=await verify({},{});
  assert.equal(result.verified,false);assert.deepEqual(result.missingRequired,['products']);
});
test('bounded verification rejects excessive scans',async()=>{
  await assert.rejects(()=>verify({products:{p:{},q:{}}},{products:{p:{},q:{}}},{maxDocuments:1}),{code:'CONTROL_VERIFY_LIMIT'});
});
test('unreachable replica cannot establish parity',async()=>{
  await assert.rejects(()=>verify({products:{p:{}}},{},{temporary:{collection(){throw Object.assign(new Error('quota'),{code:8});}}}),{code:8});
});
