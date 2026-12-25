import {createHmac} from 'node:crypto';
import {tursoExecute} from './_turso.js';
import {archiveToken} from './api/recovery-customer-reconciliation.js';

const fields={
 registrations:'email whatsapp registrationId poin points saldo balance',
 orders:'orderId registrationId userId customerId customerEmail customerWa email whatsapp total amount status paymentStatus productId productName quantity points pointsAdded poinReward createdAt',
 user_poins:'email whatsapp registrationId userId orderId originalOrderId pointsAdded amount poin points createdAt source type',
 poin_redeems:'email whatsapp registrationId userId cost poinCost status orderId createdAt'
};
const clean=x=>String(x??'').trim();
const mail=x=>clean(x).toLowerCase();
const phone=x=>{const s=clean(x).replace(/[()+ .-]/g,'').replace(/^0/,'62');return /^\d{8,16}$/.test(s)?s:''};
const num=x=>Number.isSafeInteger(x)?x:typeof x==='string'&&/^-?\d+$/.test(x)&&Number.isSafeInteger(+x)?+x:null;
const count=(xs,test)=>xs.filter(test).length;
function by(rows,key){
 const map=new Map();
 for(const row of rows){const v=key(row);if(!v)continue;if(!map.has(v))map.set(v,[]);map.get(v).push(row)}
 return map;
}
function scalar(v){return v?.stringValue??v?.integerValue??v?.doubleValue??v?.timestampValue??null}
async function source(env,collection){
 const token=await archiveToken(env);
 const prefix='projects/shoppe-muja-prime/databases/(default)/documents/'+collection+'/';
 const rows=[],seen=new Set(),time=new Date(Date.now()-10000).toISOString();
 let page='';
 do{
  const url=new URL('https://firestore.googleapis.com/v1/'+prefix.slice(0,-1));
  url.searchParams.set('pageSize','300');url.searchParams.set('readTime',time);
  if(page)url.searchParams.set('pageToken',page);
  for(const k of fields[collection].split(' '))url.searchParams.append('mask.fieldPaths',k);
  const res=await fetch(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(18000),redirect:'manual'}).catch(()=>{throw Error('ARCHIVE_FETCH')});
  if(!res.ok)throw Error('FIRESTORE_'+res.status);
  const data=await res.json().catch(()=>{throw Error('ARCHIVE_JSON')});
  if(data.documents!==undefined&&!Array.isArray(data.documents))throw Error('ARCHIVE_FORMAT');
  for(const doc of data.documents||[]){
   const id=doc.name?.slice(prefix.length);
   if(!doc.name.startsWith(prefix)||!id||id.includes('/')||seen.has(id))throw Error('ARCHIVE_PATH');
   seen.add(id);
   const row={id};
   for(const k of fields[collection].split(' '))row[k]=scalar(doc.fields?.[k]);
   rows.push(row);
  }
  page=data.nextPageToken||'';
  if(rows.length>3000||page&&!data.documents?.length)throw Error('limit');
 }while(page);
 return {rows,time};
}
const queries={
 users:'SELECT id,email,whatsapp,points,balance FROM users ORDER BY id LIMIT 3001',
 orders:'SELECT id,user_id,product,qty,amount,state,points,created FROM orders ORDER BY id LIMIT 3001',
 products:'SELECT id,name,active FROM products ORDER BY id LIMIT 3001',
 history:'SELECT id,user_id,original_order_id,points_added,match_status FROM legacy_point_history ORDER BY id LIMIT 3001'
};
const cols={users:'id email whatsapp points balance',orders:'id owner product qty amount state points created',products:'id name active',history:'id owner order points status'};
async function load(env,keys){
 const target=new URL(env.TURSO_DATABASE_URL);
 if(target.protocol!=='libsql:'||target.host!=='mujaprime-production-mujamila.aws-ap-southeast-1.turso.io'||target.username||target.password||target.hash||target.search||!['','/'].includes(target.pathname))throw Error('target');
 const result=await tursoExecute(env,keys.map(k=>({sql:queries[k]})));
 const out={};
 for(const [i,k] of keys.entries()){
  const rows=result[i]?.response?.result?.rows,names=cols[k].split(' ');
  if(!Array.isArray(rows)||rows.length>3000)throw Error('limit');
  out[k]=rows.map(row=>{
   if(row.length!==names.length||row[0]?.value==null)throw Error('shape');
   return Object.fromEntries(names.map((name,j)=>[name,row[j]?.value??null]));
  });
  if(new Set(out[k].map(r=>r.id)).size!==rows.length)throw Error('duplicate');
 }
 return out;
}
export function analyse({users,orders=[],products=[],history=[],auth=[]},kind,src,secret){
 const keyed=(rows)=>new Map(rows.map(r=>[r.id,r]));
 const ids=keyed(users),em=by(users,r=>mail(r.email)),wa=by(users,r=>phone(r.whatsapp)),os=keyed(orders),ps=keyed(products);
 const tag=(type,id)=>createHmac('sha256',secret).update('mp-read-audit-v1/'+type+'/'+id).digest('hex').slice(0,16);
 const cases=[],stats={};
 const inc=k=>{stats[k]=(stats[k]||0)+1};
 function flag(id,...reasons){cases.push([tag(kind,id),...reasons]);}
 function signals(s,owner){
  const email=mail(s.customerEmail||s.email),mobile=phone(s.customerWa||s.whatsapp);
  const a=em.get(email)||[],b=wa.get(mobile)||[],explicit=clean(s.registrationId||s.userId||s.customerId);
  const overlap=a.filter(x=>b.includes(x));
  return [!email?'email_absent':!a.length?'email_unknown':a.length>1?'email_shared':'email_unique',
   !mobile?'wa_absent':!b.length?'wa_unknown':b.length>1?'wa_shared':'wa_unique',
   a.length&&b.length&&!overlap.length?'contacts_disagree':overlap.length===1?'contacts_converge':'ownership_unresolved',
   !explicit?'no_registration':!ids.has(explicit)?'unknown_registration':owner&&explicit!==owner?'registration_differs':'registration_found',
   ...owner&&((email&&mail(ids.get(owner)?.email)!==email)||(mobile&&phone(ids.get(owner)?.whatsapp)!==mobile))?['owner_contact_differs']:[]];
 }
 if(kind==='local'||kind==='registrations'){
  stats.customers=users.length;stats.duplicateEmailGroups=count([...em.values()],v=>v.length>1);
  stats.sharedPhones=count([...wa.values()],v=>v.length>1);stats.authRows=auth.length;
  stats.points=users.every(x=>num(x.points)!=null)?users.reduce((n,x)=>n+num(x.points),0):null;
  stats.nonzeroBalances=count(users,x=>num(x.balance)!=null&&num(x.balance)!==0);
  const sourceIds=keyed(src);
  stats.missingEmail=count(users,u=>!mail(u.email));stats.noValidPhone=count(users,u=>!phone(u.whatsapp));stats.sharedPhoneRows=count(users,u=>wa.get(phone(u.whatsapp))?.length>1);
  for(const r of users){
   const reasons=[];
   if(!mail(r.email)||!clean(r.id))reasons.push('incomplete',!mail(r.email)?'no_email':'no_id',!phone(r.whatsapp)?'no_valid_phone':'has_phone');
   if(em.get(mail(r.email))?.length>1)reasons.push('duplicate_email',wa.get(phone(r.whatsapp))?.length===1?'distinct_phone':'phone_not_unique');
   if(kind==='registrations'){
    const d=sourceIds.get(r.id);
    if(!d)reasons.push('no_source_id');
    else{
     inc('same_id');
     if(mail(d.email)!==mail(r.email))reasons.push('email_differs');
     if(phone(d.whatsapp)!==phone(r.whatsapp))reasons.push('phone_differs');
     if(d.registrationId&&d.registrationId!==r.id)reasons.push('registration_differs');
     for(const [key,val,db] of [['points',d.poin??d.points,r.points],['balance',d.saldo??d.balance,r.balance]]){
      if(num(val)==null)inc(key+'_unverified');
      else if(num(val)!==num(db))reasons.push(key+'_differs');
      else inc(key+'_same');
     }
    }
   }
   if(reasons.length){reasons.forEach(inc);flag(r.id,...reasons)}
  }
  for(const a of auth){
   const u=ids.get(a.registration_id);
   if(!u)inc('auth_missing_turso');
   else{inc('auth_same_id');if(mail(u.email)!==mail(a.email))inc('auth_email_differs');if(phone(u.whatsapp)!==phone(a.whatsapp))inc('auth_wa_differs')}
  }
  stats.sourceOnly=count(src,d=>!ids.has(d.id));
 }
 if(kind==='orders'||kind==='local'){
  stats.orders=orders.length;stats.active=count(products,p=>Number(p.active)===1);stats.inactive=count(products,p=>Number(p.active)===0);
  stats.amount=orders.every(x=>num(x.amount)!=null)?orders.reduce((n,x)=>n+num(x.amount),0):null;
  stats.orphanOwners=count(orders,r=>!ids.has(r.owner));stats.orphanProducts=count(orders,r=>!ps.has(r.product));
  stats.afterSnapshot=count(orders,r=>Number(r.created)>Date.parse('2026-12-24T08:27:44.974Z')/1000);
 }
 if(kind==='orders'){
  const matched=new Set(),refs=by(src,r=>r.orderId);
  stats.duplicateBusinessIds=count([...refs.values()],v=>v.length>1);
  stats.sourceAmount=src.every(x=>num(x.total??x.amount)!=null)?src.reduce((n,x)=>n+num(x.total??x.amount),0):null;
  for(const s of src){
   const direct=os.get(s.id),alt=os.get(s.orderId);
   const row=direct||alt,reasons=[];
   if(direct&&alt&&direct!==alt)reasons.push('id_collision');
   if(refs.get(s.orderId)?.length>1)reasons.push('duplicate_reference');
   if(!row){
    inc('source_only');const v=signals(s);
    flag(s.id,'source_only',...reasons,...v,num(s.total??s.amount)===0?'zero_amount':num(s.total??s.amount)==null?'amount_unknown':'amount_present',!s.productId?'no_product_id':ps.has(s.productId)?'product_found':'product_missing');continue;
   }
   if(matched.has(row.id))reasons.push('multiple_source_rows');
   matched.add(row.id);inc(direct?'document_id':'alternate_id');
   for(const [k,v,w] of [['amount',s.total??s.amount,row.amount],['qty',s.quantity,row.qty],['earned',s.pointsAdded??s.points??s.poinReward,row.points]]){
    if(num(v)==null)inc(k+'_unknown');else if(num(v)!==num(w))reasons.push(k+'_differs');else inc(k+'_same');
   }
   if(s.productId&&s.productId!==row.product)reasons.push('product_differs');
   if(!s.productId)inc('product_id_absent');
   if(s.productName&&mail(s.productName)!==mail(ps.get(row.product)?.name))inc('product_label_differs');
   for(const [k,v] of [['payment',s.paymentStatus],['status',s.status]])inc(!v?k+'_unknown':mail(v)===mail(row.state)?k+'_same':k+'_different_label');
   const sig=signals(s,row.owner);
   if(sig.includes('owner_contact_differs')||sig.includes('registration_differs'))reasons.push('check_owner',...sig);
   if(reasons.length){reasons.forEach(inc);flag(s.id,...reasons)}
  }
  stats.matchedUnique=matched.size;stats.tursoOnly=orders.length-matched.size;
  for(const r of orders)if(!matched.has(r.id))flag(r.id,'turso_only',Number(r.created)>Date.parse('2026-12-24T08:27:44.974Z')/1000?'after_snapshot':'date_requires_review');
 }
 if(kind==='user_poins'||kind==='local'){
  const docs=keyed(src);stats.history=history.length;
  for(const r of history){
   const state=['matched','conflict','unmatched'].includes(r.status)?r.status:'other';inc(state);
   const o=os.get(r.order);
   if(o&&o.owner===r.owner)inc('order_owner_match');
   if(kind!=='user_poins')continue;
   const d=docs.get(r.id);
   if(d){inc('point_id');const val=num(d.pointsAdded??d.poin??d.points??d.amount);if(val==null)inc('delta_unknown');else if(val!==num(r.points))inc('delta_differs');
    if((d.orderId||d.originalOrderId)&&r.order!==(d.orderId||d.originalOrderId))inc('order_reference_differs');
   }
   if(state!=='matched')flag(r.id,state,...(d?signals(d,o?.owner):['missing_source_document']),!r.order?'no_order_reference':!o?'order_not_found':'order_found');
  }
  const logIds=keyed(history);stats.extraPointDocs=count(src,s=>!logIds.has(s.id));
 }
 if(kind==='poin_redeems'){
  for(const d of src){inc(num(d.cost??d.poinCost)==null?'cost_unknown':'cost_present');inc(!d.status?'status_unknown':'status_present');flag(d.id,'verify_redemption',...signals(d))}
 }
 return {stats,cases};
}
export async function audit(env,kind){
 if(!['local',...Object.keys(fields)].includes(kind))throw Error('kind');
 const keys={local:Object.keys(queries),orders:['users','orders','products'],registrations:['users'],user_poins:['users','orders','history'],poin_redeems:['users']}[kind];
 const data=await load(env,keys).catch(()=>{throw Error('ARCHIVE_TURSO')});
 if(kind==='local'||kind==='registrations'){
  const auth=await env.DB.prepare("SELECT registration_id,email,whatsapp FROM muja_member_auth WHERE status='active' LIMIT 3001").all();
  if(!auth.success||auth.results.length>3000)throw Error('auth');
  data.auth=auth.results;
 }
 const {rows,time}=kind==='local'?{rows:[],time:null}:await source(env,kind);
 return {kind,readTime:time,sourceRows:time?rows.length:null,...analyse(data,kind,rows,env.AUTH_SECRET)};
}
