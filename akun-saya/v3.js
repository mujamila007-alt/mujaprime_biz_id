const el=id=>document.getElementById(id), value=id=>el(id).value;
const handle=fn=>async event=>{
 event?.preventDefault?.();
 try{await fn(event)}catch(e){alert(e.message)}
};
const date=n=>new Date(n).toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'long'});
const nextProduct=new URLSearchParams(location.search).get('produk');
const nextPage=new URLSearchParams(location.search).get('next');
function enter(){location.replace(nextPage==='join'?'/user-join/':nextPage==='rewards'?'/tukar-point/':nextProduct?'/detail-produk.html?id='+encodeURIComponent(nextProduct):'/akun-saya/')}
function switchTab(tab){
 const login=tab==='login';
 for(const [id,on] of [['formLogin',login],['formRegister',!login],['tabLogin',login],['tabReg',!login]]){
  el(id).classList.toggle('active',on);
  if(id.startsWith('tab'))el(id).setAttribute('aria-pressed',String(on));
  else el(id).style.display=on?'block':'none';
 }
 el('accessTitle').textContent=login?'Masuk ke akun':'Buat akun';
 el('accessLead').textContent=login?'Masuk dengan email atau Google sesuai pilihan saat daftar.':'Daftar sekali. Kamu tetap masuk selama 7 hari di perangkat ini.';
}
async function resize(file){
 if(!file)return null;
 if(file.size>3000000||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Pilih foto JPG, PNG atau WebP maksimal 3 MB.');
 const img=await createImageBitmap(file),canvas=document.createElement('canvas'),d=Math.min(img.width,img.height);
 canvas.width=canvas.height=180;
 canvas.getContext('2d').drawImage(img,(img.width-d)/2,(img.height-d)/2,d,d,0,0,180,180);
 img.close();
 return canvas.toDataURL('image/jpeg',.8);
}
function saveCode(code,afterSave){
 const panel=document.createElement('dialog'),text=document.createElement('p'),button=document.createElement('button');
 text.textContent='Simpan kode pemulihan sekali pakai ini di tempat aman. Kode hanya ditampilkan sekali.';
 const field=document.createElement('input');
 field.value=code;field.readOnly=true;field.onclick=()=>field.select();
 field.style.width='100%';button.textContent=afterSave?'Sudah disimpan, lanjutkan':'Sudah disimpan, lanjut masuk';button.className='submit-access';
 button.onclick=()=>panel.close();panel.oncancel=e=>e.preventDefault();
 panel.onclose=()=>{panel.remove();if(afterSave)return afterSave();switchTab('login');el('manualLogin').hidden=false;el('chooseLogin').hidden=true};
 panel.append(text,field,button);document.body.append(panel);panel.showModal();
}
async function googleEntry(){
 const {client,nonce}=await muja('challenge');
 const script=document.createElement('script');
 script.src='https://accounts.google.com/gsi/client';
 script.onload=()=>{
  google.accounts.id.initialize({client_id:client,nonce,callback:handle(async({credential})=>{
   try{await muja('google',{nonce,credential});enter()}
   catch(e){if(e.status===401){location.reload();return}throw e}
  })});
  for(const id of ['googleMemberRegister','googleMemberLogin']){
   el(id).hidden=false;
   google.accounts.id.renderButton(el(id),{theme:'outline',shape:'pill',size:'large'});
  }
 };
 document.head.append(script);
}
function entry(){
 document.body.classList.add('account-entry');
 el('notRegisteredState').style.display='block';
 switchTab(nextProduct||nextPage?'login':'register');
 for(const kind of ['Login','Register']){
  const btn=el('choose'+kind);
  btn.disabled=false;
  btn.onclick=()=>{btn.hidden=true;el('manual'+kind).hidden=false};
 }
 el('regSecurity').disabled=el('regSecurity').hidden=false;
 el('regBtn').textContent='Daftar';
 el('regPhoto').onchange=handle(async()=>{
  el('regPhotoPreview').src=await resize(el('regPhoto').files[0]);el('regPhotoPreview').style.display='block';
 });
 el('manualRegister').onsubmit=handle(async()=>{
  if(value('regPassword')!==value('regPasswordConfirm'))throw Error('Kata sandi tidak sama.');
  const email=value('regEmail').trim();
  const credential=await customerCredential(email,value('regPassword'));
  const {recovery}=await muja('register',{name:value('regName'),wa:value('regWa'),email,credential,photo:await resize(el('regPhoto').files[0])});
  el('manualRegister').reset();el('loginEmail').value=email;
  // Never persist the password or derived credential on the device.
  saveCode(recovery,async()=>{
   try{await muja('login',{email,credential});enter()}
   catch{
    switchTab('login');el('manualLogin').hidden=false;el('chooseLogin').hidden=true;
    el('accessLead').textContent='Akun sudah dibuat. Masukkan kata sandi untuk melanjutkan.';
   }
  });
 });
 el('manualLogin').onsubmit=handle(async()=>{await muja('login',{email:value('loginEmail'),credential:await customerCredential(value('loginEmail'),value('loginPassword'))});enter()});
 el('recoverV3').onclick=handle(async()=>{
  const email=value('loginEmail'),password=value('loginPassword');
  if(!email||password.length<10)throw Error('Isi email dan kata sandi baru minimal 10 karakter pada formulir masuk.');
  const code=prompt('Kode pemulihan sekali pakai');
  if(code)saveCode((await muja('reset',{email,credential:await customerCredential(email,password),code:code.trim()})).recovery);
 });
 googleEntry().catch(()=>{});
}
function historyV3(kind,items){
 const order=kind==='Order';
 el(order?'orderHistoryCount':'redeemHistoryCount').textContent=items.length;
 for(const prefix of ['', 'settings']){
  const list=el((prefix?prefix+kind:kind.toLowerCase())+'HistoryList');
  list.textContent=items.length?'':order?'Belum ada pesanan.':'Belum ada penukaran poin.';
  for(const row of items){
   const card=document.createElement('details'),title=document.createElement('summary');
   title.textContent=row.title+' · '+(order?statusV3[row.state]:row.cost+' poin · '+(row.delivered?'Dikirim':'Menunggu admin'));
   card.append(title,date(row.created));
   if(order){
    card.style.overflowWrap='anywhere';
    card.append(' · '+row.reward+' poin'+(row.state==='paid'?' diterima':' setelah lunas')+' · '+row.id+' · '+row.method.toUpperCase()+' · '+rupiahV3(row.amount));
    if(row.state==='waiting'){
     const link=document.createElement('a');link.href='/payment/?id='+encodeURIComponent(row.id);link.textContent=' Lanjut bayar';card.append(link);
    }
   }
   list.append(card);
  }
 }
}
function account({user:u,orders,redemptions}){
 document.body.classList.add('signed-in');document.body.classList.remove('account-entry');el('registeredState').style.display='block';
 for(const [id,text] of Object.entries({infoName:u.name,profileName:u.name,userPoin:u.points,walletValue:rupiahV3(u.wallet),infoEmail:u.email,infoWa:u.wa||'Belum diisi',infoDate:date(u.created),memberSinceText:'Sejak '+date(u.created)}))el(id).textContent=text;
 if(u.photo){el('profileAvatar').style.background='center / cover url('+u.photo+')';el('profileInitial').style.display='none'}
 window.openEditModal=()=>{el('editName').value=u.name;el('editWa').value=u.wa;el('editEmailInput').value=u.email;el('editModal').classList.add('open')};
 window.closeEditModal=()=>el('editModal').classList.remove('open');
 window.saveEdit=handle(async()=>{await muja('profile',{name:value('editName'),wa:value('editWa')});location.reload()});
 el('avatarInput').onchange=handle(async()=>{await muja('profile',{name:u.name,wa:u.wa,photo:await resize(el('avatarInput').files[0])});location.reload()});
 window.doLogout=handle(async()=>{await muja('logout');location.replace('/akun-saya/')});
 window.changeMemberPassword=handle(async()=>{
  if(value('newMemberPassword')!==value('confirmMemberPassword'))throw Error('Konfirmasi berbeda.');
  await muja('password',{credential:await customerCredential(u.email,value('currentMemberPassword')),newCredential:await customerCredential(u.email,value('newMemberPassword'))});location.reload();
 });
 el('voucherBtn').onclick=handle(async()=>{
  const code=prompt('Kode voucher poin');
  if(code){await muja('voucher',{code:code.trim()});location.reload()}
 });
 if(u.usesGoogle)el('settingsPanelSecurity').querySelector('.setting-card').textContent='Kelola sandi dan pemulihan melalui akun Google Anda.';
 historyV3('Order',orders);historyV3('Redeem',redemptions);
}
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
muja('me').then(account).catch(e=>{
 if(e.status===401)entry();
 else {el('loadingState').textContent=e.message;return}
}).finally(()=>{if(el('registeredState').style.display==='block'||el('notRegisteredState').style.display==='block')el('loadingState').style.display='none'});
