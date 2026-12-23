import { readAdminToken } from "../_admin-auth.js";
import { tursoExecute } from "../_turso.js";

const COLLECTIONS=["access_tokens","ai_chat_logs","app_installs","app_stats","collection_items","deleted_accounts","email_logs","leaderboard","manual_members","capcut_members","orders","poin_products","poin_redeems","products","registered_emails","registrations","sections","settings","user_poins"];
const noStore={"Cache-Control":"no-store, max-age=0"};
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
async function firestoreCount(project,collection,token){
  const url="https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(project)+"/databases/(default)/documents:runAggregationQuery";
  const response=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({structuredAggregationQuery:{structuredQuery:{from:[{collectionId:collection}]},aggregations:[{alias:"total",count:{}}]}}),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error("Firestore "+collection+" HTTP "+response.status);
  const data=await response.json();
  const raw=data.find(item=>item.result?.aggregateFields?.total)?.result?.aggregateFields?.total?.integerValue;
  const count=Number(raw);
  if(raw==null||!Number.isSafeInteger(count)||count<0)throw new Error("Invalid aggregation result");
  return count;
}
export async function onRequest({request,env}){
  const reply=(body,status=200)=>Response.json(body,{status,headers:noStore});
  if(request.method!=="GET")return reply({error:"Method not allowed"},405);
  if(!await readAdminToken(request,env))return reply({error:"Admin login required"},401);
  const result={ok:true,source:{provider:"firestore",collections:{},totalDocuments:0},destination:{provider:"turso",tables:[],totalRows:0},errors:[]};
  try{
    const a=parseAccount(env),token=await googleToken(a);result.source.projectId=a.projectId;
    for(const collection of COLLECTIONS){const count=await firestoreCount(a.projectId,collection,token);result.source.collections[collection]=count;result.source.totalDocuments+=count;}
  }catch(error){result.ok=false;result.errors.push({area:"firestore",message:error.message});}
  try{
    // Use one metadata query and one batched count query. Do not issue one
    // Turso HTTP request per table: Cloudflare Workers has a subrequest cap.
    const tables=await tursoExecute(env,[{sql:"SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"}]);
    const rows=tables[0]?.response?.result?.rows||[],cols=tables[0]?.response?.result?.cols||[],names=cols.map(c=>c.name);
    const records=rows.map(row=>Object.fromEntries(row.map((v,i)=>[names[i],v?.value??null])))
      .filter(record=>/^[A-Za-z_][A-Za-z0-9_]*$/.test(String(record.name||"")));
    if(records.length){
      const countSql=records.map(record=>"SELECT '"+String(record.name).replace(/'/g,"''")+"' AS name, COUNT(*) AS n FROM \""+String(record.name)+"\"").join(" UNION ALL ");
      const counted=await tursoExecute(env,[{sql:countSql}]);
      const countRows=counted[0]?.response?.result?.rows||[];
      const countCols=counted[0]?.response?.result?.cols||[];
      const countNames=countCols.map(c=>c.name);
      for(const row of countRows){
        const item=Object.fromEntries(row.map((v,i)=>[countNames[i],v?.value??null]));
        const schema=records.find(record=>record.name===item.name)?.sql||null;
        const count=Number(item.n||0);
        result.destination.tables.push({name:String(item.name),rows:count,schema});
        result.destination.totalRows+=count;
      }
    }
  }catch(error){result.ok=false;result.errors.push({area:"turso",message:error.message});}
  return reply(result,result.ok?200:503);
}
