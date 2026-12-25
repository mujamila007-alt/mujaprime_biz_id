// Unwired UI adapter; caller must obtain challenge from authenticated server.
export function renderReviewerGoogleButton(gis,container,challenge,submit){
 if(!gis?.accounts?.id||!container||typeof submit!=="function"||!/^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(challenge?.clientId||"")||!/^[A-Za-z0-9_-]{43}$/.test(challenge?.nonce||""))throw Error("Invalid reviewer challenge");
 let used=false;
 gis.accounts.id.initialize({client_id:challenge.clientId,nonce:challenge.nonce,auto_select:false,ux_mode:"popup",callback:async response=>{
 if(used||typeof response?.credential!=="string")return;
 used=true;
 try{await submit(response.credential,challenge.nonce);}catch{/* Caller displays generic failure only. */}
 }});
 gis.accounts.id.renderButton(container,{theme:"outline",size:"large",text:"signin_with"});
}
