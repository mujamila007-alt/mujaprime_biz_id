import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {verifyRegistrationOwnership} from '../functions/_legacy-ownership.js';
test('exact registration and email required, fail closed',async()=>{
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const env={LEGACY_RECOVERY_ENABLED:'true',LEGACY_PILOT_ENABLED:'true',LEGACY_PILOT_REGISTRATION_ID:'id123',TURSO_DATABASE_URL:'libsql://mujaprime-production-mujamila.aws-ap-southeast-1.turso.io',TURSO_AUTH_TOKEN:'synthetic'};
 const row={status:'active',registration_id:'id123',email:'test@example.com'};
 const original=globalThis.fetch;
 let rows=[[{value:'id123'},{value:'TEST@example.com'}]];
 try{
 globalThis.fetch=async()=>Response.json({results:[{response:{result:{rows}}}]});
 assert.equal(await verifyRegistrationOwnership(env,row),true);
 assert.equal(await verifyRegistrationOwnership(env,{...row,status:'pending'}),false);
 assert.equal(await verifyRegistrationOwnership({...env,TURSO_DATABASE_URL:'libsql://wrong.example.com'},row),false);
 rows[0][1].value='other@example.com';
 assert.equal(await verifyRegistrationOwnership(env,row),false);
 rows[0][1].value=row.email;rows[0][0].value='wrong';
 assert.equal(await verifyRegistrationOwnership(env,row),false);
 rows=[[{value:'id123'},{value:row.email}],[{value:'other'},{value:row.email}]];assert.equal(await verifyRegistrationOwnership(env,row),false);
 globalThis.fetch=async()=>new Response('',{status:503});
 assert.equal(await verifyRegistrationOwnership(env,row),false);
 }finally{globalThis.fetch=original;}
});
