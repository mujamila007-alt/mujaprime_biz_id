import test from "node:test";
import assert from "node:assert/strict";
import {onRequest} from "../functions/api/customer-enroll.js";
const url="https://example.test/api/customer-enroll";
const env={MP_CUSTOMER_ENROLLMENT_ENABLED:"true",MP_FIREBASE_AUTH_PROJECT_ID:"shoppe-muja-prime"};
for(const [name,method,headers,config,status] of [
 ["GET denied","GET",{},env,405],
 ["disabled by default","POST",{}, {},503],
 ["cross origin denied","POST",{Origin:"https://other.test"},env,403],
 ["missing token denied","POST",{Origin:"https://example.test"},env,401],
 ["malformed token denied","POST",{Origin:"https://example.test",Authorization:"Bearer invalid"},env,401],
 ["wrong project denied","POST",{Origin:"https://example.test",Authorization:"Bearer invalid"},{...env,MP_FIREBASE_AUTH_PROJECT_ID:"other"},503]
]){
 test(name,async()=>{const r=await onRequest({request:new Request(url,{method,headers}),env:config});assert.equal(r.status,status);assert.equal((await r.json()).checkoutEnabled,false);});
}
