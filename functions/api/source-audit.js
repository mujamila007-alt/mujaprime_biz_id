const COLLECTIONS = ["access_tokens","ai_chat_logs","app_installs","app_stats","collection_items","deleted_accounts","email_logs","leaderboard","manual_members","capcut_members","orders","poin_products","poin_redeems","products","registered_emails","registrations","sections","settings","user_poins"];
const b64url = bytes => {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
};
const enc = value => b64url(new TextEncoder().encode(JSON.stringify(value)));
function pemBytes(pem) {
  const body = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
  const binary = atob(body);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
async function accessToken(account) {
  const now = Math.floor(Date.now()/1000);
  const header = enc({alg:"RS256",typ:"JWT"});
  const claim = enc({iss:account.client_email,scope:"https://www.googleapis.com/auth/datastore",aud:account.token_uri||"https://oauth2.googleapis.com/token",iat:now,exp:now+3600});
  const input = header+"."+claim;
  const key = await crypto.subtle.importKey("pkcs8",pemBytes(account.private_key),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(input));
  const assertion = input+"."+b64url(new Uint8Array(sig));
  const response = await fetch(account.token_uri||"https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion})});
  if(!response.ok) throw new Error("Google OAuth HTTP "+response.status);
  return (await response.json()).access_token;
}
async function countCollection(project,collection,token) {
  let pageToken="",count=0,pages=0;
  do {
    const url = new URL("https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(project)+"/databases/(default)/documents/"+collection);
    url.searchParams.set("pageSize","1000");
    if(pageToken)url.searchParams.set("pageToken",pageToken);
    const response=await fetch(url,{headers:{Authorization:"Bearer "+token}});
    if(!response.ok)throw new Error("Firestore "+collection+" HTTP "+response.status);
    const data=await response.json();
    count+=(data.documents||[]).length;pages++;
    pageToken=data.nextPageToken||"";
    if(pages>10000)throw new Error("Audit paginasi dihentikan untuk keamanan.");
  }while(pageToken);
  return count;
}
export async function onRequest({request,env}) {
  if(request.method!=="GET")return Response.json({error:"Method not allowed"},{status:405});
  try {
    const account=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON||"{}");
    if(!account.project_id||!account.client_email||!account.private_key)throw new Error("Service account Firebase tidak lengkap.");
    const token=await accessToken(account);
    const counts={};
    for(const collection of COLLECTIONS)counts[collection]=await countCollection(account.project_id,collection,token);
    return Response.json({ok:true,projectId:account.project_id,collections:counts,totalDocuments:Object.values(counts).reduce((a,b)=>a+b,0)},{headers:{"Cache-Control":"no-store"}});
  }catch(error){
    console.error("[temporary-source-audit]",error?.message||"error");
    return Response.json({ok:false,error:error?.message||"Audit sumber gagal"},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
