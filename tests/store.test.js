import test from 'node:test';
import assert from 'node:assert/strict';
import { checkout, purchaseInput, anonymize, validSubscription, storeAction } from '../api/_store.js';
const session={registrationId:'member1',email:'test@example.org'};
const proof='data:image/jpeg;base64,'+Buffer.from('ffd8ff'+'00'.repeat(128)+'ffd9','hex').toString('base64');
const data={productId:'item1',checkoutId:'a'.repeat(32),price:25000,method:'qris',proof};
function mock(){
 const store=new Map([['registrations/member1',{email:session.email,name:'Private Name',whatsapp:'08123456789'}],['collection_items/item1',{name:'Product 1',price:25000,poinReward:10}]]);
 const db={collection:c=>({doc:i=>c+'/'+i}),runTransaction:fn=>fn({
   get:async key=>({exists:store.has(key),data:()=>store.get(key)}),
   create:(key,value)=>{assert(!store.has(key));store.set(key,value)}
 })};
 return {store,db};
}
test('checkout uses session, saves proof separately and retries return the same invoice',async()=>{
 const {db,store}=mock();
 const a=await checkout(db,session,{...data,customerName:'other',poinReward:100});
 const b=await checkout(db,session,data);
 assert.equal(a.token,b.token);assert.equal(a.invoice,b.invoice);assert.equal(b.repeat,true);
 assert.equal(store.size,5);
 const order=store.get('orders/'+a.id);
 assert.equal(order.customerName,'Private Name');
 assert.equal(order.poinReward,10);
 assert.equal(order.verification,'automatic');
 assert.equal(order.paymentProof,undefined);
 assert.equal(store.get('_mp_receipts/'+a.id).proof,proof);
 assert.deepEqual(anonymize(order),{buyer:'Pembeli ••••',product:'Product 1'});
});
test('checkout rejects stale price, inactive item, mismatched member and changed retry',async()=>{
 const {db,store}=mock();
 await assert.rejects(checkout(db,session,{...data,price:1}),{status:409});
 await assert.rejects(checkout(db,{...session,email:'invalid@example.org'},data),{status:401});
 store.get('collection_items/item1').status='inactive';
 await assert.rejects(checkout(db,session,data),{status:409});
 assert.equal(store.size,2);
 store.get('collection_items/item1').status='active';
 await checkout(db,session,data);
 await assert.rejects(checkout(db,session,{...data,method:'bsi'}),{status:409});
});
test('checkout rejects incomplete proof, invalid id or method',()=>{
 for(const diff of [{proof:''},{proof:'data:image/jpeg;base64,/9j/AA=='},{method:'invalid'},{productId:'../other'}])
  assert.throws(()=>purchaseInput({...data,...diff}),{status:400});
});
test('receipt and notification endpoints require admin, checkout needs login',async()=>{
 for(const action of ['shop:proof','shop:confirm','shop:key','shop:subscribe','shop:checkout']){
   const res={setHeader(){},status(v){this.code=v;return this},json(){}};
   await storeAction({headers:{'x-muja-shop':'1',origin:'https://example.org',host:'example.org'}},res,{action});
   assert.equal(res.code,401);
 }
});
test('subscriptions are limited to supported push hosts',()=>{
 const keys={p256dh:'a'.repeat(87),auth:'b'.repeat(22)};
 assert(validSubscription({endpoint:'https://fcm.googleapis.com/test',keys}));
 assert(!validSubscription({endpoint:'https://example.org/test',keys}));
});
