import test from 'node:test';
import assert from 'node:assert/strict';
import {googleBinding,googleIdentity,googleClientId} from '../api/_google-member.js';

const req={headers:{host:'example.org',origin:'https://example.org','x-muja-google':'1'}};
const claims={email:'member@example.org',email_verified:true,sub:'123',exp:Date.now()/1000+60};
const mock=p=>({async verifyIdToken({audience,idToken}){
  assert.equal(audience,process.env.GOOGLE_CLIENT_ID);
  assert.equal(idToken,'token');
  return {getPayload:()=>p};
}});

test('Google login requires configuration, same origin and verified claims',async()=>{
  process.env.GOOGLE_CLIENT_ID='';
  assert.equal(googleClientId(),'');
  assert.equal(await googleIdentity(req,'token',mock(claims)),null);
  process.env.GOOGLE_CLIENT_ID='123-test.apps.googleusercontent.com';
  for(const headers of [{origin:'https://other.org'},{'x-muja-google':''}])
    assert.equal(await googleIdentity({headers:{...req.headers,...headers}},'token',mock(claims)),null);
  for(const change of [{email_verified:false},{sub:''},{exp:1},{email:''}])
    assert.equal(await googleIdentity(req,'token',mock({...claims,...change})),null);
  assert.deepEqual(await googleIdentity(req,'token',mock(claims)),{email:claims.email,sub:'123'});
});
test('Google link is specific to the member, subject and current password',()=>{
  process.env.AUTH_SECRET='test-only-session-secret-for-tests';
  const row={registration_id:'id',password_hash:'test-hash'};
  const value=googleBinding(row,'123');
  assert.equal(value,googleBinding(row,'123'));
  assert.notEqual(value,googleBinding(row,'456'));
  assert.notEqual(value,googleBinding({...row,password_hash:'reset'},'123'));
  assert.notEqual(value,googleBinding({...row,registration_id:'other'},'123'));
});
