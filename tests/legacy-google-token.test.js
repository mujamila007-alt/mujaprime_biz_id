import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {verifyGoogleIdentity,probeGoogleKeys} from '../functions/_legacy-google-token.js';
import {authenticateLegacyGoogle} from '../functions/_legacy-google-login.js';
test('signed Google token claims and signature',async()=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const env={GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com'},now=10000;
 const claims={iss:'https://accounts.google.com',aud:env.GOOGLE_CLIENT_ID,sub:'subject',email:'test@example.com',email_verified:true,iat:now-10,exp:now+3600};
 const b=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const token=(p,h={alg:'RS256',kid:'test'})=>{const input=b(h)+'.'+b(p);return input+'.'+sign('RSA-SHA256',Buffer.from(input),privateKey).toString('base64url');};
 const original=globalThis.fetch;
 try{
 globalThis.fetch=async()=>Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'test',alg:'RS256',use:'sig'}]});
 assert.deepEqual(await verifyGoogleIdentity(env,token(claims),now),{sub:'subject',email:'test@example.com',email_verified:true});
 for(const patch of [{aud:'wrong'},{iss:'wrong'},{exp:now},{email_verified:false},{azp:'wrong'},{iat:now+1000}])assert.equal(await verifyGoogleIdentity(env,token({...claims,...patch}),now),null);
 assert.equal(await verifyGoogleIdentity(env,token(claims,{alg:'none',kid:'test'}),now),null);
 const t=token(claims),parts=t.split('.');parts[2]=(parts[2][0]==='A'?'B':'A')+parts[2].slice(1);
 assert.equal(await verifyGoogleIdentity(env,parts.join('.'),now),null);
 assert.equal(await authenticateLegacyGoogle({},null,t),null);
 const keys={keys:[{...publicKey.export({format:'jwk'}),kid:'test',alg:'RS256',use:'sig'}]};
 let calls=0;globalThis.fetch=async(url,options)=>{assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs');assert.equal(options.redirect,'manual');assert.ok(options.signal);assert.equal(!!options.headers,calls===0);if(++calls===1)throw Error('network');return Response.json(keys);};
 assert.ok(await verifyGoogleIdentity(env,t,now));assert.equal(calls,2);
 for(const [reason,fetcher] of [['JWKS_NETWORK',async()=>{throw Error('private detail')}],['JWKS_HTTP',async()=>new Response('',{status:503})],['JWKS_HTTP',async()=>new Response(null,{status:302,headers:{Location:'https://example.invalid/'}})],['JWKS_JSON',async()=>new Response('not json')],['JWKS_FORMAT',async()=>Response.json({keys:[]})]]){
 globalThis.fetch=fetcher;const diagnostic={};assert.equal(await verifyGoogleIdentity(env,t,now,null,diagnostic),null);assert.deepEqual(diagnostic,{reason});
 }
 }finally{globalThis.fetch=original;}
});

test('runtime probe aborts both timed-out attempts without token',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
 globalThis.fetch=async(url,{signal})=>{calls++;return new Promise((resolve,reject)=>signal.addEventListener("abort",()=>reject(Error("aborted")),{once:true}));};
 const result=await probeGoogleKeys(5);assert.equal(result.ok,false);assert.equal(result.reason,"JWKS_TIMEOUT");assert.equal(calls,2);
 }finally{globalThis.fetch=original;}
});

import {isolateFetch} from '../functions/api/recovery-jwks-runtime.js';
test('diagnostic isolates signal and redirect without using keys',async()=>{const original=globalThis.fetch;try{globalThis.fetch=async(url,options)=>{assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs');if(options.signal)throw new TypeError('private');return new Response(null,{status:200});};assert.deepEqual(await isolateFetch(),[{mode:'signal-only',status:null,reason:'TYPE_ERROR'},{mode:'redirect-only',status:200,reason:'HTTP_RESPONSE'},{mode:'bare',status:200,reason:'HTTP_RESPONSE'}]);}finally{globalThis.fetch=original;}});
