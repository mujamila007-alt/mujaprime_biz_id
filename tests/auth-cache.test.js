import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
test("auth and external requests never enter service worker cache",async()=>{
 const handlers={},origin="https://www.mujaprime.biz.id";let opens=0,puts=0;
 vm.runInNewContext(readFileSync(new URL("../sw.js",import.meta.url),"utf8"),{self:{location:{origin},addEventListener:(n,f)=>handlers[n]=f},URL,Response,fetch:async()=>new Response("test",{headers:{"Cache-Control":"private, no-store"}}),caches:{open:async()=>{opens++;return {match:async()=>null,put:async()=>{puts++}}}}});
 const run=async(url,mode="navigate",destination="")=>{let result;handlers.fetch({request:{url,method:"GET",mode,destination},respondWith:p=>{result=p}});await result;return result;};
 for(const p of ["/api/reviewer-enrollment","/admin.html","/akun-saya/","/login/","/daftar/","/checkout/","/keranjang/","/riwayat/","/tukar-poin/","/?code=x"])await run(origin+p);
 assert.equal(await run("https://accounts.google.com/gsi/client","cors","script"),undefined);
 assert.equal(opens,0);
 await run(origin+"/catalog.css","cors","style");assert.equal(opens,1);assert.equal(puts,0);
});
