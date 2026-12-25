import test from "node:test";
import assert from "node:assert/strict";
import {issuePasswordReset} from "../functions/_legacy-reset-issuer.js";
test("issuer fails closed before database access for disabled flag, cross-origin and invalid nonce",async()=>{
 const DB={prepare(){throw Error("unexpected DB access")}};
 const env={DB,LEGACY_PASSWORD_RESET_ENABLED:"true",LEGACY_GOOGLE_REBIND_ENABLED:"true"};
 const request=(origin,header="1")=>new Request("https://www.mujaprime.biz.id/api/reset",{method:"POST",headers:{Origin:origin,"X-Muja-Reset":header}});
 const nonce="A".repeat(43);
 assert.equal(await issuePasswordReset({...env,LEGACY_PASSWORD_RESET_ENABLED:"false"},request("https://www.mujaprime.biz.id"),"invalid",nonce),null);
 assert.equal(await issuePasswordReset(env,request("https://example.com"),"invalid",nonce),null);
 assert.equal(await issuePasswordReset(env,request("https://www.mujaprime.biz.id","0"),"invalid",nonce),null);
 assert.equal(await issuePasswordReset(env,request("https://www.mujaprime.biz.id"),"invalid","bad"),null);
});
