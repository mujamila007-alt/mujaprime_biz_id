
const thumbnails={};
let googleKeys;
const googleVerifier={async verifyIdToken({idToken,audience}){
 const parts=idToken.split('.');
 if(parts.length!==3)throw Error('JWT');
 const [h,p,s]=parts;
 const header=JSON.parse(Buffer.from(h,'base64url'));
 if(!header.kid||header.alg!=='RS256')throw Error('alg');
 if(!googleKeys||googleKeys.until<Date.now()){
  const r=await fetch('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(4000)});
  if(!r.ok)throw Error('keys');
  googleKeys={keys:(await r.json()).keys,until:Date.now()+300000};
 }
 const jwk=googleKeys.keys.find(k=>k.kid===header.kid&&k.alg==='RS256'&&k.use==='sig');
 if(!jwk||!crypto.verify('RSA-SHA256',Buffer.from(h+'.'+p),crypto.createPublicKey({key:jwk,format:'jwk'}),Buffer.from(s,'base64url')))throw Error('signature');
 const claims=JSON.parse(Buffer.from(p,'base64url'));
 if(!['accounts.google.com','https://accounts.google.com'].includes(claims.iss)||claims.aud!==audience||!Number.isFinite(claims.exp)||!Number.isFinite(claims.iat)||claims.iat>Date.now()/1000+60||claims.exp<=Date.now()/1000)throw Error('claims');
 return {getPayload:()=>claims};
}};
const notReady=()=>{throw Object.assign(Error('Service unavailable'),{status:503})};
function services(env,ctx){
 const process={env:{...env,VERCEL_ENV:'production',FIREBASE_BACKEND:'primary',CATALOG_SOURCE:'firestore',
  D1_MEMBER_AUTH_URL:'https://internal.invalid/account',R2_IMAGE_STORE_URL:'https://internal.invalid/media',
  D1_MEMBER_AUTH_TOKEN:crypto.randomUUID(),R2_IMAGE_STORE_TOKEN:crypto.randomUUID()}};
 const fetch=async(input,init)=>{
  if(input===process.env.D1_MEMBER_AUTH_URL||input===process.env.R2_IMAGE_STORE_URL){
   const auth=input===process.env.D1_MEMBER_AUTH_URL;
   const payload=JSON.parse(init.body);
   if(env.MP_ENABLE_WRITES!=='yes'&&!['get','read','health'].includes(payload.action))return notReady();
   const req=new Request(input,init);
   return auth?authService.fetch(req,{DB:env.DB,AUTH_TOKEN:process.env.D1_MEMBER_AUTH_TOKEN}):imageService.fetch(req,{IMAGES:env.IMAGES,IMAGE_TOKEN:process.env.R2_IMAGE_STORE_TOKEN});
  }
  return globalThis.fetch(input,init);
 };
 const db=connect(env),getFirestore=()=>db;
 const getFirestoreForBackend=b=>b==='primary'?db:notReady();
 const getFirebaseBackendInfo=b=>b==='primary'?{projectId:project}:notReady();
 const isQuotaExceeded=e=>e?.code==='RESOURCE_EXHAUSTED'||e?.code===8;
 const sendNotification=notReady;
