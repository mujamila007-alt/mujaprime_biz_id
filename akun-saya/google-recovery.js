const panel=document.getElementById("mp-google-recovery");
const button=panel.querySelector("button"),logout=panel.querySelector("[data-logout]"),status=panel.querySelector("[role=status]");
let auth,signIn,provider,signOut,emailSignIn,resetPassword;

// Render only server-authorized recovery data; never use HTML from customer fields.
const dashboard=document.createElement("section");
dashboard.hidden=true;
dashboard.setAttribute("aria-label","Dashboard pelanggan");
dashboard.style.cssText="margin:16px 0;padding:16px;border:1px solid currentColor;border-radius:14px;text-align:left";
status.after(dashboard);
function renderRecoveryDashboard(session){
 dashboard.replaceChildren();
 dashboard.hidden=!session?.authenticated||!session.dashboard;
 if(dashboard.hidden)return;
 const data=session.dashboard;
 for(const [tag,value] of [["h3","Dashboard akun"],["p","Nama: "+(data.name||"Pelanggan")],["p","Poin historis: "+(data.historicalPoints??"Belum tersedia")],["p","Mode baca saja — transaksi dan penukaran poin ditahan."]]){
 const el=document.createElement(tag);el.textContent=value;dashboard.append(el);
 }
 const balance=document.createElement("p");balance.textContent="Saldo tercatat: "+(data.historicalBalance==null?"Belum tersedia":"Rp "+String(data.historicalBalance));dashboard.append(balance);
 const heading=document.createElement("h4");heading.textContent="Riwayat pesanan (maksimal 20 terbaru)";dashboard.append(heading);
 if(!Array.isArray(data.orders)||!data.orders.length){const p=document.createElement("p");p.textContent=Array.isArray(data.orders)?"Belum ada pesanan tercatat.":"Riwayat belum tersedia.";dashboard.append(p);}
 else for(const order of data.orders){const p=document.createElement("p");p.textContent=[order.product??"Produk", "Jumlah: "+(order.quantity??"-"),"Rp "+(order.amount??"-"),order.state??"-"].join(" | ");dashboard.append(p);}
 logout.hidden=false;
}
let generation=0;
function clearDashboard(){
 generation++;
 dashboard.hidden=true;
 dashboard.replaceChildren();
 status.textContent="";
}
window.addEventListener("pagehide",clearDashboard);
window.addEventListener("pageshow",e=>{if(e.persisted)restoreRecoveryDashboard();});
async function restoreRecoveryDashboard(){
 const current=generation;
 try{
 const r=await fetch("/api/customer-session",{credentials:"same-origin",cache:"no-store"});
 if(!r.ok)return;
 const s=await r.json();
 if(current===generation&&s.authenticated){renderRecoveryDashboard(s);logout.hidden=false;}
 }catch{}
}
restoreRecoveryDashboard();

const messages={'auth/popup-blocked':'Popup diblokir browser.','auth/popup-closed-by-user':'Jendela Google ditutup.','auth/unauthorized-domain':'Domain belum diizinkan Firebase.','auth/operation-not-allowed':'Metode login belum aktif.','auth/network-request-failed':'Koneksi Firebase gagal.','auth/invalid-credential':'Email atau kata sandi tidak valid.','auth/account-exists-with-different-credential':'Gunakan metode login akun sebelumnya.'};
function showError(e){status.textContent=messages[e?.code]||'Autentikasi gagal. Silakan hubungi admin.';}
async function verifySession(user){logout.hidden=false;status.textContent='Firebase berhasil masuk. Memeriksa akses akun...';try{const token=await user.getIdToken();const response=await fetch('/api/customer-dashboard',{headers:{Authorization:'Bearer '+token},cache:'no-store'});const data=await response.json();status.textContent=data.code==='IDENTITY_RECONCILIATION_REQUIRED'?'Identitas terverifikasi. Kepemilikan akun lama masih perlu diverifikasi.':'Firebase berhasil masuk, tetapi akses dashboard belum tersedia.';}catch{status.textContent='Firebase berhasil masuk, tetapi koneksi dashboard gagal.';}}
button.disabled=true;
async function prepare(){
 try{
 const r=await fetch("/api/customer-auth-config",{cache:"no-store"}),c=await r.json();
 if(!r.ok||!c.ok){status.textContent="Login Google belum tersedia. Konfigurasi sedang disiapkan.";return;}
 const app=await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js");
 const sdk=await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js");
 auth=sdk.initializeAuth(app.initializeApp({apiKey:c.apiKey,authDomain:c.authDomain,projectId:c.projectId},"muja-recovery"),{persistence:sdk.inMemoryPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver});
 resetPassword=sdk.sendPasswordResetEmail;emailSignIn=sdk.signInWithEmailAndPassword;signIn=sdk.signInWithPopup;provider=new sdk.GoogleAuthProvider();signOut=sdk.signOut;
 button.disabled=false;
 }catch{status.textContent="Konfigurasi Google gagal dimuat. Muat ulang halaman.";}
}
prepare();
button.disabled=false;
// Use the nonce-bound Google OIDC path for legacy accounts, not a Firebase ID token.
let gisLoad;
function loadGoogleIdentity(){
 if(window.google?.accounts?.id)return Promise.resolve();
 if(!gisLoad)gisLoad=new Promise((resolve,reject)=>{const script=document.createElement("script");script.src="https://accounts.google.com/gsi/client";script.async=true;script.onload=resolve;script.onerror=()=>{gisLoad=null;reject(Error("Google SDK"));};document.head.append(script);});
 return gisLoad;
}
async function googlePost(body){
 const r=await fetch("/api/customer-login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Muja-Google":"1"},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok||!data.ok)throw Error("Google recovery denied");return data;
}
button.addEventListener("click",async()=>{
 button.disabled=true;
 try{
 await loadGoogleIdentity();
 const challenge=await googlePost({action:"challenge"});
 const holder=document.createElement("div");
 holder.style.margin="8px auto";
 const old=panel.querySelector("[data-google-legacy]");if(old)old.remove();
 holder.dataset.googleLegacy="1";button.after(holder);
 window.google.accounts.id.initialize({client_id:challenge.clientId,nonce:challenge.nonce,auto_select:false,callback:async result=>{
 holder.remove();button.disabled=true;const current=++generation;
 try{
 const field=document.getElementById("loginPassword");
 const password=challenge.rebindEnabled?field.value:undefined;
 field.value="";
 await googlePost({action:"google",credential:result.credential,nonce:challenge.nonce,password});
 const r=await fetch("/api/customer-session",{credentials:"same-origin",cache:"no-store"}),s=await r.json();
 if(current!==generation)return;
 if(!r.ok||!s.authenticated||!s.dashboard)throw Error("Dashboard unavailable");
 renderRecoveryDashboard(s);logout.hidden=false;status.textContent=`Selamat datang, ${s.dashboard.name||"Pelanggan"}. Poin historis: ${s.dashboard.historicalPoints??"belum tersedia"}. Transaksi masih ditahan.`;
 }catch{status.textContent="Login Google akun lama belum berhasil. Hubungi admin untuk pemeriksaan kepemilikan.";}finally{button.disabled=false;}
 }});
 window.google.accounts.id.renderButton(holder,{theme:"outline",size:"large",text:"signin_with"});
 status.textContent=challenge.rebindEnabled?"Untuk pengaitan pertama, isi kata sandi lama pada kolom login, lalu pilih akun Google. Login berikutnya tidak memerlukan kata sandi lama.":"Pilih akun melalui tombol Google di bawah.";
 }catch{status.textContent="Login Google akun lama belum tersedia.";}finally{button.disabled=false;}
});
logout.addEventListener("click",async()=>{
 clearDashboard();
 logout.disabled=true;
 try{
  const [recovery,firebase]=await Promise.allSettled([
   fetch("/api/customer-login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Muja-Logout":"1"},body:JSON.stringify({action:"logout"})}),
   auth&&signOut?signOut(auth):Promise.resolve()
  ]);
  const confirmed=recovery.status==="fulfilled"&&recovery.value.ok&&firebase.status==="fulfilled";
  logout.hidden=confirmed;
  status.textContent=confirmed?"Sesi ditutup.":"Logout belum terkonfirmasi. Coba lagi.";
 }finally{logout.disabled=false;}
});

const form=document.getElementById("manualLogin");
form.addEventListener("submit",async e=>{e.preventDefault();e.stopImmediatePropagation();const current=++generation;const b=document.getElementById("loginBtn");b.disabled=true;try{const response=await fetch("/api/customer-login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"password",email:document.getElementById("loginEmail").value.trim(),password:document.getElementById("loginPassword").value})});const data=await response.json();if(response.ok&&data.ok){const check=await fetch("/api/customer-session",{credentials:"same-origin",cache:"no-store"});const session=await check.json();if(current!==generation)return;if(!check.ok||!session.authenticated){status.textContent="Sesi pelanggan belum terverifikasi.";return;}renderRecoveryDashboard(session);logout.hidden=false;status.textContent=session.dashboard?`Selamat datang, ${session.dashboard.name||"Pelanggan"}. Poin historis: ${session.dashboard.historicalPoints??"belum tersedia"}. Transaksi masih ditahan.`:"Sesi terverifikasi, tetapi data dashboard belum tersedia.";return;}if(!["RECOVERY_DISABLED","RECOVERY_WRITE_HOLD"].includes(data.code)||!auth){status.textContent=data.code==="AUTH_FAILED"?"Login tidak berhasil. Periksa kredensial atau hubungi admin.":"Login pelanggan belum tersedia.";return;}const result=await emailSignIn(auth,document.getElementById("loginEmail").value.trim(),document.getElementById("loginPassword").value);await verifySession(result.user);}catch(e){showError(e);}finally{b.disabled=false;document.getElementById("loginPassword").value="";}},true);

const reset=document.createElement("button");reset.type="button";reset.id="mp-firebase-reset";reset.textContent="Reset kata sandi Firebase";reset.style.cssText="display:block;margin:10px auto;background:transparent;border:0;color:inherit;text-decoration:underline;cursor:pointer";form.append(reset);reset.addEventListener("click",async()=>{const field=document.getElementById("loginEmail");if(!auth||!field.value||!field.validity.valid){status.textContent="Masukkan email yang valid terlebih dahulu.";return;}reset.disabled=true;try{await resetPassword(auth,field.value.trim());status.textContent="Jika akun Firebase tersedia, petunjuk reset dikirim ke email.";}catch{status.textContent="Permintaan reset belum dapat diproses. Coba lagi nanti.";}finally{reset.disabled=false;}});
