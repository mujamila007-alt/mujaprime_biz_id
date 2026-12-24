import test from "node:test";
import assert from "node:assert/strict";
import {status} from "../functions/api/turso-admin-status.js";
const env={TURSO_DATABASE_URL:"libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"};
const req=(method="GET")=>new Request("https://example.test/api/turso-admin-status",{method});
const yes=async()=>true;
const never=async()=>{assert.fail("unexpected database call")};
test("rejects unauthenticated and write requests",async()=>{
 assert.equal((await status(req(),env,async()=>false,never)).status,401);
 assert.equal((await status(req("POST"),env,yes,never)).status,405);
});
test("rejects staging host",async()=>{
 assert.equal((await status(req(),{TURSO_DATABASE_URL:"libsql://mujaprime-staging-fixture.turso.io"},yes,never)).status,503);
});
test("empty or populated destination never enables checkout",async()=>{
 for(const n of [0,42]){
 const res=await status(req(),env,yes,async(_,stmts)=>{assert.equal(stmts.length,14);assert.ok(stmts.every(s=>/^SELECT COUNT/.test(s.sql)));return stmts.map(()=>({type:"ok",response:{result:{rows:[[{type:"integer",value:String(n)}]]}}}));});
 const body=await res.json();assert.equal(res.status,200);assert.equal(body.authoritative,false);assert.equal(body.checkoutEnabled,false);assert.equal(body.counts.users,n);
 }
});
test("malformed response fails closed",async()=>{
 assert.equal((await status(req(),env,yes,async()=>[])).status,503);
});
