const panel=document.getElementById("mp-google-recovery");
const button=panel.querySelector("button"),logout=panel.querySelector("[data-logout]"),status=panel.querySelector("[role=status]");
let auth,signIn,provider,signOut;
button.disabled=true;
async function prepare(){
 try{
 const r=await fetch("/api/customer-auth-config",{cache:"no-store"}),c=await r.json();
 if(!r.ok||!c.ok){status.textContent="Login Google belum tersedia. Konfigurasi sedang disiapkan.";return;}
 const app=await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js");
 const sdk=await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js");
 auth=sdk.initializeAuth(app.initializeApp({apiKey:c.apiKey,authDomain:c.authDomain,projectId:c.projectId},"muja-recovery"),{persistence:sdk.inMemoryPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver});
 signIn=sdk.signInWithPopup;provider=new sdk.GoogleAuthProvider();signOut=sdk.signOut;
 button.disabled=false;
 }catch{status.textContent="Konfigurasi Google gagal dimuat. Muat ulang halaman.";}
}
prepare();
button.addEventListener("click",async()=>{
 if(!auth)return;
 button.disabled=true;
 try{
 const result=await signIn(auth,provider);
 logout.hidden=false;
 const token=await result.user.getIdToken();
 const response=await fetch("/api/customer-dashboard",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
 const data=await response.json();
 status.textContent=data.code==="IDENTITY_RECONCILIATION_REQUIRED"?"Identitas Google terverifikasi. Hubungi admin untuk verifikasi kepemilikan akun lama. Data dan transaksi belum dibuka.":"Akses akun belum tersedia. Silakan hubungi admin.";
 }catch{status.textContent="Login belum berhasil. Silakan coba kembali.";}
 finally{button.disabled=false;}
});
logout.addEventListener("click",async()=>{if(auth&&signOut)await signOut(auth);logout.hidden=true;status.textContent="Sesi Google ditutup.";});
