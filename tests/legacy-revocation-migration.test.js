import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createRecoverySession,verifyRecoverySession,revokeRecoverySession,clearRecoveryCookie} from '../functions/_legacy-session.js';
test('additive migrations preserve legacy row and logout invalidates session',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec("CREATE TABLE muja_member_auth(registration_id TEXT PRIMARY KEY,session_version INTEGER,status TEXT,locked_until INTEGER); INSERT INTO muja_member_auth VALUES('id',1,'active',NULL)");
 for(let i=0;i<2;i++)for(const p of ['legacy-login-rate.sql','legacy-google-nonce.sql'])sql.exec(readFileSync(new URL('../scripts/'+p,import.meta.url),'utf8'));
 assert.equal(sql.prepare('SELECT session_version FROM muja_member_auth').get().session_version,1);
 const DB={prepare:q=>({bind:(...a)=>({first:async()=>sql.prepare(q).get(...a)||null})})};
 const env={DB,AUTH_SECRET:'synthetic-test-secret-not-production',LEGACY_RECOVERY_ENABLED:'true'};
 const token=await createRecoverySession(env,'id',1);
 const req=origin=>new Request('https://example.com/logout',{method:'POST',headers:{Origin:origin,'X-Muja-Logout':'1'}});
 assert.equal(await revokeRecoverySession(env,req('https://other.example'),token),false);
 assert.ok(await verifyRecoverySession(env,DB,token));
 assert.equal(await revokeRecoverySession(env,req('https://example.com'),token),true);
 assert.equal(await verifyRecoverySession(env,DB,token),null);
 assert.equal(await revokeRecoverySession(env,req('https://example.com'),token),false);
 assert.match(clearRecoveryCookie(),/Max-Age=0/);
 }finally{sql.close();}
});
