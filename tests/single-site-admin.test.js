import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {onRequest} from "../functions/api/_middleware.js";
test("single site admin has no failover controls or replica requests",()=>{
 const html=readFileSync(new URL("../admin.html",import.meta.url),"utf8");
 assert.doesNotMatch(html,/firebaseFailoverPanel|loadFirebaseFailoverStatus|firebaseReplicaRequest|repairFirebaseBackup|changeFirebaseBackend/);
 assert.match(html,/recovery-scrypt-runtime/);
});
test("replica mutation and checkout remain held",async()=>{
 for(const path of ["/api/firebase-replica","/api/checkout"]){
 const response=await onRequest({request:new Request("https://www.mujaprime.biz.id"+path,{method:"POST"}),env:{},next:()=>{throw Error("unexpected write");}});
 assert.equal(response.status,503);
 }
});
