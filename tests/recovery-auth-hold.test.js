import test from "node:test";
import assert from "node:assert/strict";
import {onRequest as dashboard} from "../functions/api/customer-dashboard.js";
import {onRequest as hold} from "../functions/api/_middleware.js";
test("dashboard rejects unauthenticated requests",async()=>{
 const r=await dashboard({request:new Request("https://example.test/api/customer-dashboard"),env:{}});
 assert.equal(r.status,401);assert.equal((await r.json()).checkoutEnabled,false);
});
test("dashboard rejects malformed token",async()=>{
 const r=await dashboard({request:new Request("https://example.test/api/customer-dashboard",{headers:{Authorization:"Bearer invalid"}}),env:{MP_FIREBASE_AUTH_PROJECT_ID:"shoppe-muja-prime"}});
 assert.equal(r.status,401);
});
test("recovery blocks business mutations and registration",async()=>{
 for(const path of ["/api/checkout","/api/payment","/api/redeem","/api/customer-register"]){
 const r=await hold({request:new Request("https://example.test"+path,{method:"POST"}),next:()=>{throw Error("unexpected pass")}});
 assert.equal(r.status,503);assert.equal((await r.json()).checkoutEnabled,false);
 }
});
