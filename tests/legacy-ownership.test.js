import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {verifyRegistrationOwnership} from '../functions/_legacy-ownership.js';
test('exact registration and email required, fail closed',async()=>{
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const env={FIREBASE_PROJECT_ID:'shoppe-muja-prime',FIREBASE_CLIENT_EMAIL:'test@example.com',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'})};
 const row={status:'active',registration_id:'id123',email:'test@example.com'};
 const original=globalThis.fetch;
 let doc={name:'projects/shoppe-muja-prime/databases/(default)/documents/registrations/id123',fields:{email:{stringValue:'TEST@example.com'}}};
 try{
 globalThis.fetch=async(url)=>String(url)==='https://oauth2.googleapis.com/token'?Response.json({access_token:'synthetic'}):Response.json(doc);
 assert.equal(await verifyRegistrationOwnership(env,row),true);
 assert.equal(await verifyRegistrationOwnership(env,{...row,status:'pending'}),false);
 assert.equal(await verifyRegistrationOwnership({...env,FIREBASE_PROJECT_ID:'wrong'},row),false);
 doc.fields.email.stringValue='other@example.com';
 assert.equal(await verifyRegistrationOwnership(env,row),false);
 doc.fields.email.stringValue=row.email;doc.name+='wrong';
 assert.equal(await verifyRegistrationOwnership(env,row),false);
 globalThis.fetch=async()=>new Response('',{status:503});
 assert.equal(await verifyRegistrationOwnership(env,row),false);
 }finally{globalThis.fetch=original;}
});
