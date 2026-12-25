import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/firebase-replica.js";
test("legacy replica control is retired for every method",()=>{
 for(const method of ["GET","POST","PUT","DELETE"]){
 let status,body;
 handler({method},{setHeader(){},status(n){status=n;return this},json(v){body=v}});
 assert.equal(status,410);assert.equal(body.code,"REPLICA_CONTROL_RETIRED");assert.equal(body.checkoutEnabled,false);
 }
});
