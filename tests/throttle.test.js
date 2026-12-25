import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {onRequest as ai} from "../functions/api/ai.js";
import {onRequest as admin} from "../functions/api/auth/login.js";
test("AI needs same origin; AI and admin login are limited per IP",async()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE muja_login_rate(ip_key TEXT PRIMARY KEY,window_id INTEGER NOT NULL,attempts INTEGER NOT NULL CHECK(attempts BETWEEN 1 AND 5))");
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>db.prepare(q).get(...a)||null})})};
 const env={DB,AUTH_SECRET:"s".repeat(32),ADMIN_PASSWORD:"synthetic-admin-password"};
 const req=(path,origin="https://example.test")=>new Request("https://example.test"+path,{method:"POST",headers:{Origin:origin,"CF-Connecting-IP":"192.0.2.9"},body:JSON.stringify({password:"wrong"})});
 const realNow=Date.now;Date.now=()=>1_800_000_000_000;
 try{
  assert.equal((await ai({env,request:req("/api/ai","https://evil.test")})).status,403);
  for(const [handler,path,before] of [[ai,"/api/ai",503],[admin,"/api/auth/login",401]]){
   for(let i=0;i<5;i++)assert.equal((await handler({env,request:req(path)})).status,before);
   assert.equal((await handler({env,request:req(path)})).status,429);
  }
 }finally{Date.now=realNow;db.close();}
});
