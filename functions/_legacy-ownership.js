import {tursoExecute} from "./_turso.js";
import {pilotAllows} from "./_legacy-pilot.js";
const b64url=bytes=>{let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");};
function parseAccount(env){
  if(env.FIREBASE_SERVICE_ACCOUNT_JSON){const a=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);return {projectId:a.project_id,clientEmail:a.client_email,privateKey:a.private_key,tokenUri:a.token_uri||"https://oauth2.googleapis.com/token"};}
  if(env.FIREBASE_PROJECT_ID&&env.FIREBASE_CLIENT_EMAIL&&env.FIREBASE_PRIVATE_KEY)return {projectId:env.FIREBASE_PROJECT_ID,clientEmail:env.FIREBASE_CLIENT_EMAIL,privateKey:String(env.FIREBASE_PRIVATE_KEY).replace(/\\n/g,"\n"),tokenUri:"https://oauth2.googleapis.com/token"};
  throw new Error("Kredensial Firebase produksi belum tersedia sebagai secret Cloudflare.");
}
function pemBytes(pem){const raw=atob(String(pem).replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,""));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
async function googleToken(a){
 if(a.projectId!=="shoppe-muja-prime"||a.tokenUri!=="https://oauth2.googleapis.com/token")throw Error("Invalid source");
  const now=Math.floor(Date.now()/1000),head=b64url(new TextEncoder().encode(JSON.stringify({alg:"RS256",typ:"JWT"}))),claim=b64url(new TextEncoder().encode(JSON.stringify({iss:a.clientEmail,scope:"https://www.googleapis.com/auth/datastore",aud:a.tokenUri,iat:now,exp:now+900}))),input=head+"."+claim;
  const key=await crypto.subtle.importKey("pkcs8",pemBytes(a.privateKey),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(input));
  const response=await fetch(a.tokenUri,{method:"POST",redirect:"error",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:input+"."+b64url(new Uint8Array(signature))}),signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error("Google OAuth HTTP "+response.status);
  return (await response.json()).access_token;
}


// Internal only: caller must independently verify D1 password or legacy Google binding.
async function readRegistration(env,row,includeBinding=false){
 const deny=stage=>{if(includeBinding)console.warn(JSON.stringify({event:"legacy_binding_read_denied",stage}));return false;};
 try{
 if(!row||row.status!=="active"||typeof row.registration_id!=="string"||!row.registration_id||row.registration_id.length>220||/[\/]/.test(row.registration_id)||[".",".."].includes(row.registration_id)||typeof row.email!=="string"||!row.email||row.email!==row.email.trim().toLowerCase())return false;
 const token=await googleToken(parseAccount(env));
 if(typeof token!=="string"||!token)return false;
 const name="projects/shoppe-muja-prime/databases/(default)/documents/registrations/"+row.registration_id;
 const url=new URL("https://firestore.googleapis.com/v1/projects/shoppe-muja-prime/databases/(default)/documents/registrations/"+encodeURIComponent(row.registration_id));
 url.searchParams.append("mask.fieldPaths","email");
 if(includeBinding)url.searchParams.append("mask.fieldPaths","googleBinding");
 const res=await fetch(url,{headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!res.ok)return deny("firestore_http_"+res.status);
 const doc=await res.json(),email=doc.fields?.email?.stringValue;
 if(doc.name!==name||typeof email!=="string"||email.trim().toLowerCase()!==row.email)return false;
 return includeBinding?doc.fields?.googleBinding?.stringValue||deny("binding_missing"):true;
 }catch{return deny("firestore_or_credentials_runtime");}
}

// Diagnostic codes contain no account identifiers or credentials.
export async function diagnoseRegistrationOwnership(env,row,allowed=pilotAllows){
 if(!row||row.status!=="active"||!allowed(env,row.registration_id)||typeof row.email!=="string"||!row.email||row.email!==row.email.trim().toLowerCase())return "pilot_or_input";
 if(!env.TURSO_DATABASE_URL||!env.TURSO_AUTH_TOKEN)return "database_config_missing";
 let u;
 try{u=new URL(env.TURSO_DATABASE_URL);}catch{return "database_url_invalid";}
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))return "database_target_denied";
 let result;
 try{result=await tursoExecute(env,[{sql:"SELECT id,email FROM users WHERE id=? OR lower(trim(email))=? LIMIT 2",args:[row.registration_id,row.email]}]);}
 catch(e){const m=String(e?.message||"");if(/^Turso HTTP (401|403)$/.test(m))return "database_auth_denied";if(m.startsWith("Turso SQL gagal:"))return "database_query_failed";return "database_unavailable";}
 const rows=result[0]?.response?.result?.rows;
 if(!Array.isArray(rows))return "database_response_invalid";
 if(rows.length===0)return "identity_missing";
 if(rows.length!==1)return "identity_ambiguous";
 if(rows[0][0]?.value!==row.registration_id)return "identity_id_mismatch";
 if(typeof rows[0][1]?.value!=="string"||rows[0][1].value.trim().toLowerCase()!==row.email)return "identity_email_mismatch";
 return "ok";
}
export async function verifyRegistrationOwnership(env,row,allowed=pilotAllows){
 const stage=await diagnoseRegistrationOwnership(env,row,allowed);
 if(stage!=="ok")console.warn(JSON.stringify({event:"legacy_ownership_denied",stage}));
 return stage==="ok";
}
export async function readLegacyGoogleBinding(env,row){const v=await readRegistration(env,row,true);return typeof v==="string"&&/^[a-f0-9]{64}$/.test(v)?v:null;}

// Preserve independent historical-source check for unbound recovery, not pilot login.
export async function verifyHistoricalRegistration(env,row){return (await readRegistration(env,row))===true;}
