import test from "node:test";
import assert from "node:assert/strict";
import {inspectPilotGoogleBinding} from "../functions/_legacy-oauth-diagnostic.js";
test("diagnostic denies disabled, foreign origin and shared audience without database access",async()=>{
 const DB={prepare(){throw Error("unexpected database access")}};
 const env={DB,LEGACY_OAUTH_DIAGNOSTIC_ENABLED:"true",GOOGLE_CLIENT_ID:"123-test.apps.googleusercontent.com",OWNERSHIP_REVIEWER_CLIENT_ID:"123-test.apps.googleusercontent.com"};
 const nonce="A".repeat(43);
 const req=origin=>new Request("https://www.mujaprime.biz.id/api/diagnostic",{method:"POST",headers:{Origin:origin,"X-Muja-Diagnostic":"1"}});
 assert.equal(await inspectPilotGoogleBinding({},req("https://www.mujaprime.biz.id"),"",nonce,"",nonce),false);
 assert.equal(await inspectPilotGoogleBinding(env,req("https://www.mujaprime.biz.id"),"",nonce,"",nonce),false);
 assert.equal(await inspectPilotGoogleBinding({...env,OWNERSHIP_REVIEWER_CLIENT_ID:"456-review.apps.googleusercontent.com"},req("https://evil.example"),"",nonce,"",nonce),false);
});
