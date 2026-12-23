import {test,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {onRequest} from "../functions/api/db.js";
import {adminCookie,createAdminToken} from "../functions/_admin-auth.js";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("../turso-schema.sql",import.meta.url),"utf8"));
db.exec("INSERT INTO muja_collections(name) VALUES ('products'),('orders')");
for (const [id,data] of Object.entries({
  a:{price:2,live:true,note:null}, b:{price:5,live:1}, c:{price:5,live:false}, d:{}
})) db.prepare("INSERT INTO muja_documents(collection_name,document_id,data) VALUES ('products',?,?)").run(id,JSON.stringify(data));
const env = {MP_DB_TEST_HOST:"lab.mujaprime-biz-id.pages.dev",MP_TEST_TURSO_URL:"libsql://test.invalid",
  MP_TEST_TURSO_TOKEN:crypto.randomUUID(),MP_TEST_AUTH_SECRET:crypto.randomUUID()};
const cookie = adminCookie(await createAdminToken({AUTH_SECRET:env.MP_TEST_AUTH_SECRET},"test@example.invalid")).split(";")[0];
const origin = "https://"+env.MP_DB_TEST_HOST;
let calls=0;
const original = globalThis.fetch;
after(()=>{globalThis.fetch=original;db.close()});
globalThis.fetch = async (url,opts)=>{
  calls++;
  assert.equal(url,"https://test.invalid/v2/pipeline");
  const {requests}=JSON.parse(opts.body);
  assert.equal(requests.pop().type,"close");
  return Response.json({results:requests.map(({stmt})=>{
    assert.match(stmt.sql,/^SELECT /);
    const rows = db.prepare(stmt.sql).all(...stmt.args.map(a=>a.value)).map(r=>[
      {type:"text",value:r.document_id},{type:"text",value:r.data},{type:"integer",value:String(r.version)}
    ]);
    return {type:"ok",response:{type:"execute",result:{rows}}};
  })});
};
async function call(payload,headers={},config=env,host=origin,method="POST"){
  const request=new Request(host+"/api/db",{method,headers:{origin,cookie,"Content-Type":"application/json",...headers},
    body:method==="GET"?undefined:typeof payload==="string"?payload:JSON.stringify(payload)});
  const r=await onRequest({request,env:config});
  assert.match(r.headers.get("Cache-Control"),/no-store/);
  return [r.status,await r.json()];
}
const q={action:"query",collection:"products"};
const get={...q,action:"getDoc",id:"a"};
test("host and separate test bindings required",async()=>{
  assert.equal((await call(q,{},{}))[0],503);
  assert.equal((await call(q,{},{...env,MP_DB_TEST_HOST:"www.mujaprime.biz.id"},"https://www.mujaprime.biz.id"))[0],503);
  assert.equal((await call(q,{},{...env,MP_TEST_TURSO_TOKEN:null,TURSO_AUTH_TOKEN:crypto.randomUUID()}))[0],503);
  assert.equal(calls,0);
});
test("method, origin, session, media type, size and JSON checked before database",async()=>{
  assert.equal((await call(q,{},env,origin,"GET"))[0],405);
  for(const [headers,status] of [[{origin:"https://other.invalid"},403],[{cookie:""},401],[{cookie:cookie+"x"},401],[{"Content-Type":"text/plain"},415]])
    assert.equal((await call(q,headers))[0],status);
  assert.equal((await call("{"))[0],400);
  assert.equal((await call("x".repeat(65537)))[0],413);
  assert.equal(calls,0);
});
test("deny invalid selectors, unsupported operations and partial batches",async()=>{
  for(const bad of [{...q,collection:"other"},{...get,id:"a/b"},{...q,limit:-1},{...q,orderBy:{field:"a.b"}},
      {...q,filters:[{op:">",field:"price",value:5}]},{action:"multiQuery",queries:[q,{}]},{action:"multiQuery",queries:Array(13).fill(q)}])
    assert.equal((await call(bad))[0],400);
  for(const action of ["add","set","update","delete","batch","accountHistory","shop:checkout","member:login"])
    assert.equal((await call({action}))[0],501);
  assert.equal((await call({...q,dashboardSnapshot:true}))[0],501);
  assert.equal(calls,0);
});
test("getDoc preserves existence, version and exclusions",async()=>{
  assert.deepEqual(await call({...get,excludeFields:["note"]}),[200,{doc:{id:"a",data:{price:2,live:true},exists:true,version:1}}]);
  assert.deepEqual(await call({...get,id:"z"}),[200,{doc:{id:"z",exists:false}}]);
});
test("typed equality distinguishes missing, null, number, boolean and string",async()=>{
  for(const [field,value,ids] of [["live",1,["b"]],["live",true,["a"]],["live",false,["c"]],["note",null,["a"]],["price","2",[]],["price",5,["b","c"]],["price","a'b",[]]]){
    const [,body]=await call({...q,filters:[{field,op:"==",value}]});
    assert.deepEqual(body.docs.map(d=>d.id),ids);
  }
});
test("multiQuery single pipeline, deterministic ordering and limit",async()=>{
  const before=calls;
  const [,body]=await call({action:"multiQuery",queries:[{...q,orderBy:{field:"price",direction:"desc"},limit:2},{collection:"orders"}]});
  assert.equal(calls,before+1);
  assert.deepEqual(body.results.map(r=>r.docs.map(d=>d.id)),[["c","b"],[]]);
});
test("failed or incomplete upstream never looks like empty success",async t=>{
  for(const payload of [{results:[]},{results:[{type:"error",error:{message:"internal details"}}]},{results:[{type:"ok",response:{type:"execute",result:{rows:[[]]}}}]}]){
    const stub=t.mock.method(globalThis,"fetch",async()=>Response.json(payload));
    assert.deepEqual(await call(q),[503,{code:"DB_UNAVAILABLE"}]);
    stub.mock.restore();
  }
});

test("lab preview runs fixed checks only and refuses other hosts",async()=>{
  const {default:lab}=await import("../lab/preview.mjs");
  const settings={MP_DB_TEST_HOST:"lab-db-20261223.mujaprime-biz-id.pages.dev",MP_TEST_TURSO_URL:"libsql://mujaprime-api-lab-20261223-mujamila.aws-ap-southeast-1.turso.io",MP_TEST_TURSO_TOKEN:crypto.randomUUID(),MP_TEST_AUTH_SECRET:crypto.randomUUID()};
  const fake=globalThis.fetch;
  const request=url=>lab.fetch(new Request(url),settings);
  assert.equal((await request("https://www.mujaprime.biz.id/verify-db")).status,404);
  const host="https://lab-db-20261223.mujaprime-biz-id.pages.dev";
  assert.equal((await request(host+"/api/db")).status,404);
  globalThis.fetch=(url,opts)=>{
    assert.equal(url,"https://mujaprime-api-lab-20261223-mujamila.aws-ap-southeast-1.turso.io/v2/pipeline");
    return fake("https://test.invalid/v2/pipeline",opts);
  };
  try{
    const r=await request(host+"/verify-db");
    const data=await r.json();
    assert.deepEqual(Object.values(data.checks),Array(7).fill(true));
    const start=await request(host+"/verify-session");
    assert.equal(start.status,303);
    const c=start.headers.get("Set-Cookie").split(";")[0];
    const end=(cookie,env=settings)=>lab.fetch(new Request(start.headers.get("location"),{headers:{cookie}}),env);
    assert.equal((await end("")).status,401);
    assert.equal((await end(c+"x")).status,401);
    assert.equal((await end(c,{...settings,MP_TEST_AUTH_SECRET:crypto.randomUUID()})).status,401);
    const valid=await end(c);
    assert.equal((await valid.json()).checks.crossRequest,true);
    assert.match(valid.headers.get("Set-Cookie"),/Max-Age=0/);
    assert.equal((await lab.fetch(new Request(host+"/verify-db"),{})).status,503);
    assert.equal(r.status,200);
  }finally{globalThis.fetch=fake}
});
