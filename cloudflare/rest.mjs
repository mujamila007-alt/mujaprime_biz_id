// Firestore REST adapter for the primary project. No database selection from requests.
const project = 'shoppe-muja-prime';
const dbPath = 'projects/'+project+'/databases/(default)';
const root = dbPath+'/documents';
const baseUrl = 'https://firestore.googleapis.com/v1/';
let access;
async function token(env){
 if(access && access.expires>Date.now()+90000)return access.value;
 const sa=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON||'{}');
 if(sa.project_id!==project||sa.client_email!=='muja-cf-runtime@'+project+'.iam.gserviceaccount.com')throw Error('Firebase identity unavailable');
 const now=Math.floor(Date.now()/1000);
 const pack=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const url='https://oauth2.googleapis.com/token';
 const raw=pack({alg:'RS256',typ:'JWT'})+'.'+pack({iss:sa.client_email,aud:url,scope:'https://www.googleapis.com/auth/datastore',iat:now,exp:now+3600});
 const signed=raw+'.'+crypto.sign('RSA-SHA256',Buffer.from(raw),sa.private_key).toString('base64url');
 const r=await fetch(url,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:signed}),signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Firestore authorization failed');
 const t=await r.json();
 if(!t.access_token)throw Error('Missing authorization');
 access={expires:Date.now()+t.expires_in*1000,value:t.access_token};
 return access.value;
}
class Timestamp{
 constructor(iso){this.iso=iso;this.seconds=Math.floor(Date.parse(iso)/1000)}
 static fromDate(d){return new Timestamp(d.toISOString())}
 toDate(){return new Date(this.iso)}
 toMillis(){return Date.parse(this.iso)}
}
class Transform{constructor(change){this.change=change}}
const admin={firestore:{Timestamp,FieldValue:{
 serverTimestamp:()=>new Transform({setToServerValue:'REQUEST_TIME'}),
 increment:v=>new Transform({increment:encodeVal(v)}),
 arrayUnion:(...v)=>new Transform({appendMissingElements:{values:v.map(encodeVal)}})
}}};
const mapValues=(v,f)=>Object.fromEntries(Object.entries(v||{}).map(([k,x])=>[k,f(x)]));
function encodeVal(x){
 if(x===null)return {nullValue:null};
 if(x instanceof Timestamp)return {timestampValue:x.iso};
 if(x instanceof Date)return {timestampValue:x.toISOString()};
 if(typeof x==='boolean')return {booleanValue:x};
 if(typeof x==='string')return {stringValue:x};
 if(Number.isSafeInteger(x))return {integerValue:String(x)};
 if(Number.isFinite(x))return {doubleValue:x};
 if(Array.isArray(x))return {arrayValue:{values:x.map(encodeVal)}};
 if(x && typeof x==='object'&&!(x instanceof Transform))return {mapValue:{fields:mapValues(x,encodeVal)}};
 throw Error('Unsupported Firestore value');
}
function decodeVal(x){
 if('timestampValue'in x)return new Timestamp(x.timestampValue);
 if('integerValue'in x)return Number(x.integerValue);
 if('mapValue'in x)return mapValues(x.mapValue.fields,decodeVal);
 if('arrayValue'in x)return (x.arrayValue.values||[]).map(decodeVal);
 if('nullValue'in x)return null;
 for(const k of ['stringValue','booleanValue','doubleValue'])if(k in x)return x[k];
 throw Error('Unknown Firestore value');
}
function segment(s){
 if(typeof s!=='string'||!s||s==='.'||s==='..'||s.includes('/'))throw Error('Invalid path');
 return s;
}
const Filter={
 where:(field,op,value)=>{
  if(op!=='==')throw Error('Only equality supported');
  return {fieldFilter:{field:{fieldPath:field},op:'EQUAL',value:encodeVal(value)}};
 },
 or:(...filters)=>({compositeFilter:{op:'OR',filters}})
};
function write(op,ref,values,opt={}){
 if(op==='delete')return {delete:ref.name};
 const fields={},fieldPaths=[],transforms=[];
 for(const [key,val] of Object.entries(values)){
  if(!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)||['__proto__','constructor','prototype'].includes(key))throw Error('Unsupported field');
  if(val instanceof Transform)transforms.push({fieldPath:key,...val.change});
  else{fields[key]=encodeVal(val);fieldPaths.push(key)}
 }
 const out={update:{name:ref.name,fields}};
 if(op==='update'||opt.merge)out.updateMask={fieldPaths};
 if(op==='create'||op==='update')out.currentDocument={exists:op==='update'};
 if(transforms.length)out.updateTransforms=transforms;
 return out;
}
function connect(env){
 async function rpc(path,body){
  const r=await fetch(baseUrl+path,{method:'POST',headers:{Authorization:'Bearer '+await token(env),'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  const data=await r.json();
  if(!r.ok||data.error){const code=data.error?.status||'UNAVAILABLE';throw Object.assign(Error('Firestore: '+code),{code,status:r.status===409?409:503})}
  return data;
 }
 const snap=(ref,v)=>({id:ref.id,ref,exists:!!v,updateTime:v?.updateTime?new Timestamp(v.updateTime):undefined,data:()=>v?mapValues(v.fields,decodeVal):undefined});
 function doc(coll,id=crypto.randomUUID()){
  const ref={id,name:root+'/'+segment(coll)+'/'+segment(id),
   async read(transaction){const result=await rpc(root+':batchGet',{documents:[ref.name],transaction});const row=result[0];
    if(row?.found?.name!==ref.name&&row?.missing!==ref.name)throw Error('Invalid document response');return snap(ref,row.found)},
   get(){return ref.read()}};
  for(const k of ['create','set','update','delete'])ref[k]=(value,opt)=>commit([write(k,ref,value,opt)]);
  return ref;
 }
 function collection(coll,opts={},filters=[]){
  const query={doc:id=>doc(coll,id),where:(...args)=>collection(coll,opts,[...filters,args.length===1?args[0]:Filter.where(...args)]),
   limit:n=>collection(coll,{...opts,limit:n},filters),
   orderBy:(fieldPath,direction)=>collection(coll,{...opts,orderBy:[{field:{fieldPath},direction:direction==='desc'?'DESCENDING':'ASCENDING'}]},filters),
   select:(...keys)=>collection(coll,{...opts,select:{fields:keys.map(fieldPath=>({fieldPath}))}},filters),
   get:()=>query.read(),
   async read(transaction){
    const structuredQuery={from:[{collectionId:segment(coll)}],...opts};
    if(filters.length)structuredQuery.where=filters.length===1?filters[0]:{compositeFilter:{op:'AND',filters}};
    const data=await rpc(root+':runQuery',{structuredQuery,transaction});
    if(!Array.isArray(data)||data.some(x=>x.error)||!data.length)throw Error('Invalid query response');
    const docs=data.filter(x=>x.document).map(x=>snap(doc(coll,x.document.name.split('/').pop()),x.document));
    return {docs,size:docs.length,empty:!docs.length,forEach:cb=>docs.forEach(cb)};
   }};
  return query;
 }
 function commit(writes,transaction){
  if(env.MP_ENABLE_WRITES!=='yes')throw Error('Writes disabled');
  return rpc(root+':commit',{writes,transaction});
 }
 async function runTransaction(fn){
  if(env.MP_ENABLE_WRITES!=='yes')throw Error('Writes disabled');
  const {transaction}=await rpc(root+':beginTransaction',{options:{readWrite:{}}});
  if(!transaction)throw Error('Missing transaction');
  const writes=[],tx={get:ref=>ref.read(transaction)};
  for(const op of ['create','set','update','delete'])tx[op]=(ref,v,opt)=>{writes.push(write(op,ref,v,opt));return tx};
  try{const result=await fn(tx);await commit(writes,transaction);return result}
  catch(e){await rpc(root+':rollback',{transaction}).catch(()=>{});throw e}
 }
 return {collection,runTransaction};
}