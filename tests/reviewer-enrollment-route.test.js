import test from "node:test";
import assert from "node:assert/strict";
import {onRequest as middleware} from "../functions/api/_middleware.js";
import {onRequest as route} from "../functions/api/reviewer-enrollment.js";
import {createAdminToken} from "../functions/_admin-auth.js";
test("reviewer route stays locked and checkout remains held",async()=>{
 const env={AUTH_SECRET:"synthetic-test-secret-not-production",DB:{prepare(){throw Error("unexpected DB")}}};
 const origin="https://www.mujaprime.biz.id",cookie="muja_admin_session="+await createAdminToken(env,"admin");
 const req=(path,method="POST",auth=true,o=origin)=>new Request(origin+path,{method,headers:{Origin:o,"X-Muja-Diagnostic":"1",Cookie:auth?cookie:""}});
 const next=()=>new Response("next");
 assert.equal((await middleware({request:req("/api/reviewer-enrollment"),env,next})).status,503);
 assert.equal((await route({request:req("/api/reviewer-enrollment","GET",false),env})).status,401);
 const r=await route({request:req("/api/reviewer-enrollment","GET"),env});assert.deepEqual(await r.json(),{ok:true,enabled:false});
 assert.equal((await route({request:req("/api/reviewer-enrollment"),env})).status,503);
 const enabled={...env,OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED:"true"};
 assert.equal((await middleware({request:req("/api/reviewer-enrollment","POST",true,"https://evil.example"),env:enabled,next})).status,503);
 assert.equal((await middleware({request:req("/api/checkout"),env:enabled,next})).status,503);
 assert.equal((await route({request:req("/api/reviewer-enrollment","POST",false),env:enabled})).status,401);
});
