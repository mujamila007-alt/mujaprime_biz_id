import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
test('product save uses local cart only and leaves buy disabled',()=>{
 const page=read('detail-produk.html');
 assert.match(page,/<button class="btn-buy disabled" disabled>Pembelian sementara ditahan/);
 const start=page.indexOf("const save=document.getElementById('saveProductBtn')");
 assert.ok(start>0);
 const code=page.slice(start,page.indexOf('if(children.length){const panel=',start));
 let saved=[],click;
 const save={disabled:true,addEventListener:(event,fn)=>{assert.equal(event,'click');click=fn;}};
 const env={p:{id:'test',name:'sample'},currentProduct:{price:500,imageUrl:'/api/recovery-image?id=test'},document:{getElementById:()=>save},window:{MujaCart:{add:v=>saved.push(v),markSaved(){}}}};
 vm.runInNewContext(code,env);
 assert.equal(save.disabled,false);click();
 assert.equal(saved.length,1);assert.equal(saved[0].id,'test');
 assert.deepEqual(Object.keys(saved[0]).sort(),['id','imageUrl','name','price']);
 save.disabled=true;env.p.id='invalid/id';vm.runInNewContext(code,{...env});
 assert.equal(save.disabled,true);
});
test('account starts on login and does not invite new registrations during hold',()=>{
 const page=read('akun-saya/index.html');
 assert.match(page,/id="chooseRegister" disabled/);
 assert.match(page,/switchTab\('login'\);\s*loadPage\(\)/);
 assert.match(page,/Pendaftaran baru belum dibuka/);
});
test('account entry does not issue the held legacy session POST or trust a saved identity',()=>{
 const page=read('akun-saya/index.html');
 const code=page.slice(page.indexOf('async function loadPage(){'),page.indexOf("document.addEventListener('DOMContentLoaded'",page.indexOf('async function loadPage(){')));
 assert.match(code,/notRegisteredState/);
 assert.doesNotMatch(code,/fetch\(|innerHTML|legacyEmail/);
 assert.match(read('akun-saya/google-recovery.js'),/fetch\("\/api\/customer-session"/);
});
test('no legacy reset sender remains on the account page, D1 UI requires server opt-in',()=>{
 for(const f of ['akun-saya/index.html','akun-saya/google-recovery.js','akun-saya/password-reset.js']){
  assert.doesNotMatch(read(f),/sendPasswordResetEmail|mp-firebase-reset|resetPassword\(/);
 }
 assert.match(read('akun-saya/password-reset.js'),/if\(d\?\.enabled\)render\(\)/);
});
test('pilot does not wait for the legacy email SDK on page load',()=>{
 const source=read('akun-saya/google-recovery.js');
 assert.equal(source.match(/prepareEmailAdapter\(\)/g).length,2);
 assert.match(source,/\["RECOVERY_DISABLED","RECOVERY_WRITE_HOLD"\]\.includes\(data.code\)\|\|!await prepareEmailAdapter\(\)/);
 assert.doesNotMatch(source.slice(source.indexOf('function prepareEmailAdapter'),source.indexOf('let gisLoad')),/status\.textContent|button\.disabled/);
});
