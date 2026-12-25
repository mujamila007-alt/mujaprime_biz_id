import test from "node:test";
import assert from "node:assert/strict";
import {consumePasswordReset} from "../functions/_legacy-password-reset.js";
test("reset disabled by default and rejects nonpilot or malformed grant before database access",async()=>{
 const DB={prepare(){throw Error("unexpected database access")}};
 const env={DB,LEGACY_RECOVERY_ENABLED:"true",LEGACY_PILOT_ENABLED:"true",LEGACY_PILOT_REGISTRATION_ID:"pilot"};
 assert.equal(await consumePasswordReset(env,"pilot","A".repeat(43),"synthetic-password"),false);
 env.LEGACY_PASSWORD_RESET_ENABLED="true";
 assert.equal(await consumePasswordReset(env,"other","A".repeat(43),"synthetic-password"),false);
 assert.equal(await consumePasswordReset(env,"pilot","invalid","synthetic-password"),false);
 assert.equal(await consumePasswordReset(env,"pilot","A".repeat(43),"short"),false);
});
