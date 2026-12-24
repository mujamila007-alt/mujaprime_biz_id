// Server-only Firebase Auth lookup; never return credentials or user records to callers.
const enc=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
// Use standard AbortController and a serialized form body for Workers compatibility.
async function boundedFetch(url,options){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),15000);
 try{return await fetch(url,{...options,signal:controller.signal});}
 finally{clearTimeout(timer);}
}
export async function lookupFirebaseAccount(env,project,uid){
 let a;try{a=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON||"{}");}catch{throw Error("AUTH_JSON_INVALID");}
 if(a.project_id!==project||typeof a.client_email!=="string"||typeof a.private_key!=="string")throw Error("AUTH_SERVICE_ACCOUNT_MISMATCH");
 const now=Math.floor(Date.now()/1000),aud="https://oauth2.googleapis.com/token";
 const input=b64(enc.encode(JSON.stringify({alg:"RS256",typ:"JWT"})))+"."+b64(enc.encode(JSON.stringify({iss:a.client_email,scope:"https://www.googleapis.com/auth/identitytoolkit",aud,iat:now,exp:now+300})));
 let sig;try{
 const bytes=Uint8Array.from(atob(a.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"")),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey("pkcs8",bytes,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 sig=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,enc.encode(input));
 }catch{throw Error("AUTH_KEY_INVALID");}
 let res;try{res=await boundedFetch(aud,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:input+"."+b64(sig)}).toString(),redirect:"manual"});
 }catch(e){const kind=e?.name;throw Error(kind==="AbortError"||kind==="TimeoutError"?"AUTH_OAUTH_TIMEOUT":kind==="TypeError"?"AUTH_OAUTH_FETCH_TYPE_ERROR":"AUTH_OAUTH_NETWORK_ERROR");}
 if(res.status>=300&&res.status<400)throw Error("AUTH_OAUTH_REDIRECT_BLOCKED");
 if(!res.ok){let code;try{code=(await res.json()).error;}catch{}const allowed=new Set(["invalid_grant","invalid_client","invalid_scope","unauthorized_client","invalid_request"]);throw Error(allowed.has(code)?"AUTH_OAUTH_"+code.toUpperCase():"AUTH_OAUTH_HTTP_ERROR");}
 const access=(await res.json()).access_token;if(!access)throw Error("AUTH_OAUTH_UNAVAILABLE");
 let lookup;try{lookup=await boundedFetch("https://identitytoolkit.googleapis.com/v1/projects/"+encodeURIComponent(project)+"/accounts:lookup",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({localId:[uid]}),redirect:"manual"});
 }catch{throw Error("AUTH_LOOKUP_UNAVAILABLE");}
 if(!lookup.ok)throw Error("AUTH_LOOKUP_UNAVAILABLE");
 const users=(await lookup.json()).users||[];
 if(users.length!==1||users[0].localId!==uid)return null;
 const u=users[0],validSince=Number(u.validSince);
 if(!Number.isSafeInteger(validSince)||validSince<0)throw Error("AUTH_REVOCATION_UNKNOWN");
 return {disabled:u.disabled===true,validSince,email:typeof u.email==='string'&&u.emailVerified===true?u.email:null};
}
