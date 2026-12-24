import test from 'node:test';
import assert from 'node:assert/strict';
import {compareIds,onRequest} from '../functions/api/recovery-customer-reconciliation.js';
test('exact ID comparison does not normalize or infer ownership',()=>{
 assert.deepEqual(compareIds(['a','B','c'],['a','b','d'],['a','c']),{d1Accounts:3,tursoCustomers:3,firestoreRegistrations:2,exactTripleMatches:1,d1WithoutTurso:2,d1WithoutFirestore:1,tursoWithoutD1:2,tursoWithoutFirestore:2});
 assert.throws(()=>compareIds(['a','a'],[],[]));
 assert.throws(()=>compareIds([''],[],[]));
});
test('reject wrong method and host before database access',async()=>{
 for(const [url,method,status] of [['https://mujaprime-biz-id.pages.dev/api/recovery-customer-reconciliation','POST',405],['https://example.com/api/recovery-customer-reconciliation','GET',403]]){
 const res=await onRequest({request:new Request(url,{method}),env:{}});assert.equal(res.status,status);assert.equal((await res.json()).checkoutEnabled,false);
 }
});
