import {readAdminToken} from "../_admin-auth.js";
import {tursoExecute} from "../_turso.js";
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
  const response=await fetch(a.tokenUri,{method:"POST",redirect:"manual",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:input+"."+b64url(new Uint8Array(signature))}),signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error("Google OAuth HTTP "+response.status);
  return (await response.json()).access_token;
}

export async function archiveToken(env){
 let a,t;
 try{a=parseAccount(env);}catch{throw Error("ARCHIVE_CONFIG")}
 if(a.projectId!=="shoppe-muja-prime"||a.tokenUri!=="https://oauth2.googleapis.com/token")throw Error("ARCHIVE_PROJECT");
 try{t=await googleToken(a);}catch(e){
  if(/^Google OAuth HTTP [0-9]{3}$/.test(e.message))throw e;
  throw Error("ARCHIVE_SIGN_OR_NETWORK");
 }
 if(typeof t!=="string"||!t)throw Error("FIRESTORE_AUTH");
 return t;
}
export async function readRegistrationIds(env){
 const a=parseAccount(env),token=await googleToken(a);
 if(typeof token!=="string"||!token)throw Error();
 const ids=[];let pageToken="";const seen=new Set();
 const base="https://firestore.googleapis.com/v1/projects/shoppe-muja-prime/databases/(default)/documents/registrations";
 const prefix="projects/shoppe-muja-prime/databases/(default)/documents/registrations/";
 do{
 const url=new URL(base);url.searchParams.set("pageSize","300");url.searchParams.set("mask.fieldPaths","__name__");
 if(pageToken)url.searchParams.set("pageToken",pageToken);
 const res=await fetch(url,{headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error();
 const data=await res.json();if(!Array.isArray(data.documents)&&data.documents!==undefined)throw Error();
 for(const doc of data.documents||[]){if(typeof doc.name!=="string"||!doc.name.startsWith(prefix))throw Error();const id=doc.name.slice(prefix.length);if(!id||id.includes("/"))throw Error();ids.push(id);}
 pageToken=data.nextPageToken||"";if(ids.length>3000||seen.has(pageToken)||seen.size>=10)throw Error();seen.add(pageToken);
 }while(pageToken);
 return ids;
}
export function compareIds(d1, turso, firestore){
 const sets=[d1,turso,firestore].map(list=>{
  if(!Array.isArray(list)||list.length>3000||list.some(id=>typeof id!=="string"||!id||id.length>1500)||new Set(list).size!==list.length)throw Error("Invalid ID set");
  return new Set(list);
 });
 const [d,t,f]=sets;
 return {d1Accounts:d.size,tursoCustomers:t.size,firestoreRegistrations:f.size,exactTripleMatches:[...d].filter(id=>t.has(id)&&f.has(id)).length,d1WithoutTurso:[...d].filter(id=>!t.has(id)).length,d1WithoutFirestore:[...d].filter(id=>!f.has(id)).length,tursoWithoutD1:[...t].filter(id=>!d.has(id)).length,tursoWithoutFirestore:[...t].filter(id=>!f.has(id)).length};
}
export async function onRequest({request,env}){
 const reply=(body,status=200)=>Response.json({...body,readOnly:true,ownershipVerified:false,customerAccessEnabled:false,checkoutEnabled:false},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 if(request.method!=="GET")return reply({ok:false},405);
 if(new URL(request.url).origin!=="https://mujaprime-biz-id.pages.dev")return reply({ok:false},403);
 if(!await readAdminToken(request,env))return reply({ok:false},401);
 try{
 const u=new URL(env.TURSO_DATABASE_URL);
 if(u.protocol!=="libsql:"||u.hostname!=="mujaprime-production-mujamila.aws-ap-southeast-1.turso.io"||u.username||u.password||u.port||u.search||u.hash||!["","/"].includes(u.pathname))throw Error();
 const d=await env.DB.prepare("SELECT registration_id FROM muja_member_auth WHERE status='active' LIMIT 3001").all();
 const t=await tursoExecute(env,[{sql:"SELECT id FROM users LIMIT 3001"}]);
 const rows=t[0]?.response?.result?.rows;
 if(!d.success||!Array.isArray(rows))throw Error();
 const d1=d.results.map(x=>x.registration_id),turso=rows.map(x=>{if(x[0]?.type!=="text")throw Error();return x[0].value;});
 const firestore=await readRegistrationIds(env);
 const counts=compareIds(d1,turso,firestore);
 return reply({ok:true,stage:"EXACT_ID_COMPARISON",...counts,exactD1TursoMatches:d1.length-counts.d1WithoutTurso,firestoreReadComplete:true,identityMappingVerified:false});
 }catch{return reply({ok:false,code:"RECONCILIATION_UNAVAILABLE"},503);}
}
