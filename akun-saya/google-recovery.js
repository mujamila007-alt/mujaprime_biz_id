const panel=document.getElementById("mp-google-recovery");
const button=panel.querySelector("button"),logout=panel.querySelector("[data-logout]"),status=panel.querySelector("[role=status]");
let auth,signIn,provider,signOut,emailSignIn,resetPassword;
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
button.addEventListener("click",async()=>{
 if(!auth)return;
 button.disabled=true;
 try{
 const result=await signIn(auth,provider);
 await verifySession(result.user);
 }catch(e){showError(e);}
 finally{button.disabled=false;}
});
logout.addEventListener("click",async()=>{try{const r=await fetch("/api/customer-login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Muja-Logout":"1"},body:JSON.stringify({action:"logout"})});if(!r.ok&&r.status!==401&&r.status!==503)throw Error("logout");if(auth&&signOut)await signOut(auth);logout.hidden=true;status.textContent=r.ok?"Sesi ditutup.":"Sesi Firebase ditutup; sesi pemulihan tidak dapat dikonfirmasi.";}catch{status.textContent="Logout belum terkonfirmasi. Coba lagi.";}});

const form=document.getElementById("manualLogin");
form.addEventListener("submit",async e=>{e.preventDefault();e.stopImmediatePropagation();const b=document.getElementById("loginBtn");b.disabled=true;try{const response=await fetch("/api/customer-login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"password",email:document.getElementById("loginEmail").value.trim(),password:document.getElementById("loginPassword").value})});const data=await response.json();if(response.ok&&data.ok){const check=await fetch("/api/customer-session",{credentials:"same-origin",cache:"no-store"});const session=await check.json();if(!check.ok||!session.authenticated){status.textContent="Sesi pelanggan belum terverifikasi.";return;}logout.hidden=false;status.textContent=session.dashboard?`Selamat datang, ${session.dashboard.name||"Pelanggan"}. Poin historis: ${session.dashboard.historicalPoints??"belum tersedia"}. Transaksi masih ditahan.`:"Sesi terverifikasi, tetapi data dashboard belum tersedia.";return;}if(!["RECOVERY_DISABLED","RECOVERY_WRITE_HOLD"].includes(data.code)||!auth){status.textContent=data.code==="AUTH_FAILED"?"Login tidak berhasil. Periksa kredensial atau hubungi admin.":"Login pelanggan belum tersedia.";return;}const result=await emailSignIn(auth,document.getElementById("loginEmail").value.trim(),document.getElementById("loginPassword").value);await verifySession(result.user);}catch(e){showError(e);}finally{b.disabled=false;document.getElementById("loginPassword").value="";}},true);

const reset=document.createElement("button");reset.type="button";reset.textContent="Reset kata sandi Firebase";reset.style.cssText="display:block;margin:10px auto;background:transparent;border:0;color:inherit;text-decoration:underline;cursor:pointer";form.append(reset);reset.addEventListener("click",async()=>{const field=document.getElementById("loginEmail");if(!auth||!field.value||!field.validity.valid){status.textContent="Masukkan email yang valid terlebih dahulu.";return;}reset.disabled=true;try{await resetPassword(auth,field.value.trim());status.textContent="Jika akun Firebase tersedia, petunjuk reset dikirim ke email.";}catch{status.textContent="Permintaan reset belum dapat diproses. Coba lagi nanti.";}finally{reset.disabled=false;}});
