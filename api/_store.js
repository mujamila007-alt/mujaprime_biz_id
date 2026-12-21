import admin from 'firebase-admin';
import crypto from 'node:crypto';
import { sendNotification } from 'web-push';
import { getMemberFirestore, getValidatedMemberSession } from './_member-auth.js';
import { readAdminSession } from './_auth.js';

const stamp=()=>admin.firestore.FieldValue.serverTimestamp();
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const id=x=>typeof x==='string'&&/^[\w-]{1,160}$/.test(x);
const pushKeys=()=>JSON.parse(process.env.MUJA_PUSH_KEYS||'{}');
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');

export function purchaseInput(b) {
  if(!id(b.productId)||!id(b.checkoutId)||b.checkoutId.length<20||
    !['gopay','dana','bsi','qris'].includes(b.method))fail(400,'Pilih ulang produk dan metode pembayaran.');
  const image=b.proof;
  if(typeof image!=='string'||image.length>970000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(image))
    fail(400,'Unggah ulang bukti pembayaran yang valid.');
  const bytes=Buffer.from(image.slice(23),'base64');
  if(bytes.length<100||bytes.readUInt16BE(bytes.length-2)!==0xffd9)fail(400,'Foto bukti rusak. Unggah ulang.');
  return {productId:b.productId,method:b.method,price:Number(b.price),proof:image};
}

export async function checkout(db,session,b) {
  const input=purchaseInput(b);
  const key=hash(JSON.stringify([session.registrationId,b.checkoutId]));
  const ref=db.collection('orders').doc(key);
  const tokenRef=db.collection('access_tokens').doc(hash('token:'+key));
  return db.runTransaction(async tx=>{
    const previous=await tx.get(ref);
    if(previous.exists){
      const token=await tx.get(tokenRef);
      const order=previous.data();
      if(!token.exists||order.memberId!==session.registrationId||order.productId!==input.productId||order.paymentMethod!==input.method)
        fail(409,'Pesanan telah berubah. Lihat riwayat akun.');
      return {id:key,token:token.data().token,invoice:order.invoice,repeat:true};
    }
    let item=await tx.get(db.collection('products').doc(input.productId));
    if(!item.exists)item=await tx.get(db.collection('collection_items').doc(input.productId));
    const profile=await tx.get(db.collection('registrations').doc(session.registrationId));
    const p=item.data(),member=profile.data();
    if(!member||String(member.email||'').toLowerCase()!==session.email)fail(401,'Silakan login kembali.');
    if(!p||p.status==='inactive'||['collection','collection2'].includes(p.productType)||!p.name||!Number.isFinite(input.price)||input.price<0||Number(p.price)!==input.price)
      fail(409,'Data produk berubah. Jika sudah transfer, hubungi admin dan jangan bayar ulang.');
    const token='acc_'+crypto.randomBytes(24).toString('hex');
    const invoice='MP-'+key.slice(0,12).toUpperCase();
    const common={productName:p.name,customerName:member.name||'',customerEmail:session.email,
      customerWa:String(member.whatsapp||'').replace(/^0/,'62'),poinReward:Number(p.poinReward)||0,createdAt:stamp()};
    tx.create(ref,{...common,invoice,memberId:session.registrationId,productId:input.productId,
      price:input.price,paymentMethod:input.method,status:'success',verification:'automatic',proofStored:true});
    tx.create(db.collection('_mp_receipts').doc(key),{proof:input.proof});
    tx.create(tokenRef,{...common,token,orderId:key,status:'unused',expiresAt:new Date(Date.now()+7*86400000).toISOString()});
    return {id:key,token,invoice,repeat:false};
  });
}

export function validSubscription(sub) {
  try {
    const url=new URL(sub.endpoint);
    return url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&
      ['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','wns2-par02p.notify.windows.com'].includes(url.hostname)&&
      sub.endpoint.length<2048&&/^[\w-]{87}$/.test(sub.keys.p256dh)&&/^[\w-]{22}$/.test(sub.keys.auth);
  }catch{return false;}
}
async function notify(db,orderId){
  const keys=pushKeys();
  if(!keys.privateKey)return;
  const devices=await db.collection('_mp_devices').limit(10).get();
  await Promise.allSettled(devices.docs.map(async doc=>{
    const sub=doc.data().subscription;
    if(!validSubscription(sub))return;
    try{
      await sendNotification(sub,JSON.stringify({orderId}),{
        TTL:1800,urgency:'high',timeout:3000,
        vapidDetails:{...keys,subject:'https://www.mujaprime.biz.id/kontak/'}
      });
    }catch(e){
      if([404,410].includes(e.statusCode))await doc.ref.delete();
      else console.warn('[order-notification]',e.statusCode||'unavailable');
    }
  }));
}
export function anonymize(order){
  return {buyer:'Pembeli ••••',product:String(order.productName||'Produk digital').slice(0,80)};
}
export async function storeAction(req,res,b){
  res.setHeader('Cache-Control','no-store');
  try{
    if(b.action==='shop:recent'){
      const db=await getMemberFirestore();
      const snap=await db.collection('orders').orderBy('reviewedAt','desc').limit(4).get();
      return res.json({items:snap.docs.map(x=>x.data()).filter(o=>o.verification==='confirmed'&&o.status==='success'&&o.reviewedAt?.toMillis()>Date.now()-7*86400000).map(anonymize)});
    }
    if(req.headers.origin!=='https://'+req.headers.host||req.headers['x-muja-shop']!=='1')fail(403,'Muat ulang halaman.');
    if(['shop:check','shop:checkout'].includes(b.action)){
      const session=await getValidatedMemberSession(req);
      if(!session)fail(401,'Sesi berakhir. Login kembali dengan akun yang sama. Jangan transfer ulang.');
      const db=await getMemberFirestore();
      if(b.action==='shop:check'){
        if(!id(b.productId))fail(400,'Pilih produk dahulu.');
        let snap=await db.collection('products').doc(b.productId).get();
        if(!snap.exists)snap=await db.collection('collection_items').doc(b.productId).get();
        const item=snap.data();
        if(!item||!item.name||item.status==='inactive'||['collection','collection2'].includes(item.productType)||Number(item.stock??1)<=0)
          fail(409,'Produk belum tersedia. Pilih produk lain.');
        if(Number(item.price)!==Number(b.price)||Number(b.price)<0)fail(409,'Harga berubah. Muat ulang produk sebelum membayar.');
        return res.json({ok:true});
      }
      const result=await checkout(db,session,b);
      if(!result.repeat)await notify(db,result.id).catch(()=>console.warn('[order-notification] unavailable'));
      return res.json(result);
    }
    if(!readAdminSession(req))fail(401,'Silakan login admin.');
    const db=await getMemberFirestore();
    if(b.action==='shop:key')return res.json({key:pushKeys().publicKey});
    if(['shop:subscribe','shop:unsubscribe'].includes(b.action)){
      const sub=b.subscription;
      if(!validSubscription(sub))fail(400,'Perangkat belum didukung. Gunakan Chrome Android.');
      const ref=db.collection('_mp_devices').doc(hash(sub.endpoint));
      if(b.action==='shop:subscribe')await ref.set({subscription:sub,updatedAt:stamp()});
      else await ref.delete();
      return res.json({ok:true});
    }
    if(!id(b.id))fail(400,'Nomor pesanan tidak valid.');
    const ref=db.collection('orders').doc(b.id);
    if(b.action==='shop:proof'){
      const snap=await ref.get();
      if(!snap.exists)fail(404,'Pesanan tidak ditemukan.');
      const order=snap.data();
      if(!order.proofStored)return res.json({legacy:true});
      const receipt=await db.collection('_mp_receipts').doc(b.id).get();
      return res.json({proof:receipt.data()?.proof,invoice:order.invoice,amount:order.price,method:order.paymentMethod,confirmed:order.verification==='confirmed'});
    }
    if(b.action==='shop:confirm'){
      await db.runTransaction(async tx=>{
        const order=(await tx.get(ref)).data();
        if(!order?.proofStored||order.status!=='success'||!(await tx.get(db.collection('_mp_receipts').doc(b.id))).exists)fail(409,'Periksa pesanan kembali.');
        if(order.verification!=='confirmed')tx.update(ref,{verification:'confirmed',reviewedAt:stamp()});
      });
      return res.json({ok:true});
    }
    fail(400,'Permintaan tidak dikenal.');
  }catch(e){
    const known=[400,401,403,404,409].includes(e.status)&&!e.code;
    if(!known)console.error('[store]',b.action,e.code||e.name);
    return res.status(known?e.status:503).json({error:known?e.message:'Layanan sementara tidak tersedia. Silakan coba kembali.'});
  }
}
