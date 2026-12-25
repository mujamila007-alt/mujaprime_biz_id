import test from "node:test";
import assert from "node:assert/strict";
import {onRequest as middleware} from "../functions/api/_middleware.js";
import {onRequest as diagnostic} from "../functions/api/recovery-scrypt-runtime.js";
const www="https://www.mujaprime.biz.id", pages="https://mujaprime-biz-id.pages.dev";
const req=(host,origin,path="/api/recovery-scrypt-runtime")=>new Request(host+path,{method:"POST",headers:{"Origin":origin,"X-Muja-Diagnostic":"1"}});
const run=request=>middleware({request,env:{},next:()=>new Response("next")});
test("only exact same-origin diagnostic passes middleware; admin session still required",async()=>{
 for(const host of [www,pages]){
 const request=req(host,host);
 assert.equal(await (await run(request)).text(),"next");
 assert.equal((await diagnostic({request,env:{}})).status,401);
 }
 for(const [host,origin] of [[www,pages],[www,"https://evil.example"],["https://evil.example","https://evil.example"],["https://mujaprime.biz.id","https://mujaprime.biz.id"]]){
 const request=req(host,origin);
 assert.equal((await run(request)).status,503);
 assert.equal((await diagnostic({request,env:{}})).status,403);
 }
 assert.equal((await run(req(www,www,"/api/checkout"))).status,503);
});
