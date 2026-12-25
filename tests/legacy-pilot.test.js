import test from "node:test";
import assert from "node:assert/strict";
import {pilotAllows} from "../functions/_legacy-pilot.js";
test("pilot requires both gates and exact single registration",()=>{
 const env={LEGACY_RECOVERY_ENABLED:"true",LEGACY_PILOT_ENABLED:"true",LEGACY_PILOT_REGISTRATION_ID:"synthetic-a"};
 assert.equal(pilotAllows({}, "synthetic-a"),false);
 assert.equal(pilotAllows({...env,LEGACY_PILOT_ENABLED:"false"},"synthetic-a"),false);
 assert.equal(pilotAllows(env,"synthetic-a"),true);
 assert.equal(pilotAllows(env,"synthetic-b"),false);
 assert.equal(pilotAllows({...env,LEGACY_PILOT_REGISTRATION_ID:"*"},"*"),false);
});
