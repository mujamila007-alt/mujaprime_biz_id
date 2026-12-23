import { readAdminToken } from "../_admin-auth.js";
const b64url=bytes=>{let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");};
function parseAccount(env){
  if(env.FIREBASE_SERVICE_ACCOUNT_JSON){const a=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);return {projectId:a.project_id,clientEmail:a.client_email,privateKey:a.private_key,tokenUri:a.token_uri||"https://oauth2.googleapis.com/token"};}
  if(env.FIREBASE_PROJECT_ID&&env.FIREBASE_CLIENT_EMAIL&&env.FIREBASE_PRIVATE_KEY)return {projectId:env.FIREBASE_PROJECT_ID,clientEmail:env.FIREBASE_CLIENT_EMAIL,privateKey:String(env.FIREBASE_PRIVATE_KEY).replace(/\\n/g,"\n"),tokenUri:"https://oauth2.googleapis.com/token"};
  throw new Error("Kredensial Firebase produksi belum tersedia sebagai secret Cloudflare.");
}
function pemBytes(pem){const raw=atob(String(pem).replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,""));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
async function googleToken(a){
  const now=Math.floor(Date.now()/1000),head=b64url(new TextEncoder().encode(JSON.stringify({alg:"RS256",typ:"JWT"}))),claim=b64url(new TextEncoder().encode(JSON.stringify({iss:a.clientEmail,scope:"https://www.googleapis.com/auth/datastore",aud:a.tokenUri,iat:now,exp:now+900}))),input=head+"."+claim;
  const key=await crypto.subtle.importKey("pkcs8",pemBytes(a.privateKey),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(input));
  const response=await fetch(a.tokenUri,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:input+"."+b64url(new Uint8Array(signature))}),signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error("Google OAuth HTTP "+response.status);
  return (await response.json()).access_token;
}

const fields = {
 products:["sold","order","productType","name","title","price","stock","status","redirectPage","poinReward","category","description","image","imageUrl","createdAt","updatedAt"],
 registrations:["registeredAt","name","email","whatsapp","poin","saldo","balance","createdAt","status","membership"],
 orders:["paymentMethod","verification","customerEmail","customerWa","customerName","productName","price","total","status","createdAt","paymentStatus","quantity","orderId"],
 user_poins:["name","email","whatsapp","poin","points","amount","reason","type","createdAt"],
 access_tokens:["status","createdAt"],
 poin_redeems:["status","cost","poinCost","createdAt","email","whatsapp","productName","userName","userWa","userEmail","userId"],
 manual_members:["name","wa","email","packageName","durationMonths","usedMonths","startDate","activeUntil","status","notes","createdAt","updatedAt"],
 capcut_members:["name","wa","email","packageName","durationMonths","usedMonths","startDate","activeUntil","status","notes","createdAt","updatedAt"],
 leaderboard:["userName","userWa","purchaseCount","isVIP"],
 sections:["title","icon","type","description","status","order"],
 poin_products:["name","imageUrl","productType","cost","stock","status","description"],
 collection_items:["groupId","name","price","oldPrice","discount","stock","sold","poinReward","imageUrl","demoUrl","description","order","redirectPage"],
 app_installs:["firstOpenAt","lastOpenAt","appVersion","versionCode","openCount","brand","manufacturer","model","androidVersion","device","installId"]
};
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
function decode(v){
 if(!v||"nullValue" in v)return null;
 if("stringValue" in v)return v.stringValue;
 if("integerValue" in v)return Number(v.integerValue);
 if("doubleValue" in v)return v.doubleValue;
 if("booleanValue" in v)return v.booleanValue;
 if("timestampValue" in v)return {__mujaType:"timestamp",iso:v.timestampValue};
 if("arrayValue" in v)return (v.arrayValue.values||[]).map(decode);
 if("mapValue" in v)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,decode(x)]));
 return null;
}
async function read(a,token,q){
 const allowed=Object.hasOwn(fields,q.collection)?fields[q.collection]:null;
 if(!allowed)throw Object.assign(Error("Koleksi belum didukung"),{status:501});
 const sorts={orders:["createdAt","desc",1000],user_poins:["createdAt","desc",100],poin_redeems:["createdAt","desc",300],poin_products:["cost","asc",null],sections:["order","asc",null],leaderboard:["purchaseCount","desc",null],app_installs:["lastOpenAt","desc",200]};
 const sort=sorts[q.collection];
 if((q.orderBy||q.limit!=null)&&!(sort&&q.orderBy?.field===sort[0]&&q.orderBy?.direction===sort[1]&&(q.limit??null)===sort[2])||q.id||q.action==="getDoc")throw Object.assign(Error("Jenis query belum didukung"),{status:501});
 const filters=q.filters||[];
 if(!Array.isArray(filters)||filters.some(f=>!((q.collection==="access_tokens"&&f.field==="status"&&f.op==="=="&&f.value==="unused")||(q.collection==="collection_items"&&f.field==="groupId"&&f.op==="=="&&typeof f.value==="string"&&f.value.length<=256))))throw Object.assign(Error("Filter belum didukung"),{status:501});
 const selected=allowed.filter(k=>!(Array.isArray(q.excludeFields)&&q.excludeFields.includes(k)));
 const docs=[];let pageToken="",pages=0;
 do{
 const url=new URL("https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(a.projectId)+"/databases/(default)/documents/"+q.collection);
 url.searchParams.set("pageSize","300");for(const k of selected)url.searchParams.append("mask.fieldPaths",k);
 if(pageToken)url.searchParams.set("pageToken",pageToken);
 const res=await fetch(url,{headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error("Firestore unavailable");
 const data=await res.json();
 for(const d of data.documents||[]){
 const row=Object.fromEntries(selected.filter(k=>Object.hasOwn(d.fields||{},k)).map(k=>[k,decode(d.fields[k])]));
 if(filters.some(f=>row[f.field]!==f.value))continue;
 docs.push({id:d.name.split("/").pop(),data:row});
 }
 pageToken=data.nextPageToken||"";if(++pages>=10&&pageToken)throw Error("Pagination limit");
 }while(pageToken);
 if(q.orderBy){const val=v=>typeof v==="number"?v:Date.parse(v?.iso||v||"")||0;const k=q.orderBy.field;const sorted=docs.filter(d=>Object.hasOwn(d.data,k)).sort((a,b)=>(val(a.data[k])-val(b.data[k]))*(q.orderBy.direction==="desc"?-1:1));return {docs:q.limit==null?sorted:sorted.slice(0,q.limit)};}
 return {docs};
}
export async function onRequest({request,env}){
 if(request.method!=="POST")return reply({error:"Method not allowed"},405);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return reply({error:"Origin denied"},403);
 if(!await readAdminToken(request,env))return reply({error:"Admin login required"},401);
 try{
 const raw=await request.text();if(raw.length>16000)return reply({error:"Payload too large"},413);
 const body=JSON.parse(raw);
 if(body.action==="query" && ["products","orders","registrations","manual_members","capcut_members","leaderboard","sections","poin_products","poin_redeems","user_poins","collection_items","app_installs"].includes(body.collection) && !body.publicCatalog){
 const a=parseAccount(env);if(a.projectId!=="shoppe-muja-prime")return reply({error:"Unexpected source project"},503);
 const token=await googleToken(a);
 return reply(await read(a,token,body));
 }
 if(body.action!=="multiQuery"||body.dashboardSnapshot!==true)return reply({error:"API bisnis belum dimigrasikan",code:"CLOUDFLARE_API_NOT_MIGRATED"},501);
 if(!Array.isArray(body.queries)||body.queries.length!==6||body.queries.some((q,i)=>q.collection!==Object.keys(fields)[i]))return reply({error:"Invalid dashboard query"},400);
 const a=parseAccount(env);if(a.projectId!=="shoppe-muja-prime")return reply({error:"Unexpected source project"},503);
 const token=await googleToken(a);
 const results=await Promise.all(body.queries.map(q=>read(a,token,q)));
 return reply({results,recovery:{readOnly:true,backend:"primary"}});
 }catch(e){return reply({error:"Ringkasan Firestore belum tersedia"},e.status||503);}
}
