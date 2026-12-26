import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
const read=path=>readFileSync(path,'utf8')
const dst=new URL('../clean/flow-local.mjs',import.meta.url)
const test=read(new URL('../clean/check.mjs',import.meta.url))
const initial=read(new URL('../clean/browser.mjs',import.meta.url))
const boot=initial.slice(initial.indexOf('export const page=')+19,initial.indexOf('async function run()'))
const footer=initial.slice(initial.indexOf('const report=kind=>'),initial.lastIndexOf('</script>')+9)
const run=String.raw`
async function run(){
 const expect=(ok,why)=>{if(!ok)throw Error(why)}
 const get=async path=>{const r=await fetch('/api/'+path);expect(r.ok,'GET '+path.split('?')[0]);return r.json()}
 const account=async()=> (await get('account')).points
 await go('/admin/?tab=orders')
 const input=await wait('.gate input[type=password]')
 input.value='LOCAL_FIXTURE'
 input.form.requestSubmit()
 await wait('#signout')
 await go('/test-session')
 const config=(await get('admin-panel?area=contact')).rows[0]
 const admin=document.createElement('iframe')
 admin.width=1200
 document.body.append(admin)
 async function control(sel){
  for(let i=0;i<110;i++){
   const node=admin.contentDocument.querySelector(sel)
   if(node)return node
   await new Promise(resolve=>setTimeout(resolve,40))
  }
  throw Error('admin '+sel)
 }
 for(const [index,destination] of ['status-aktif','status-whatsapp','status-whatsapp-admin2'].entries()){
  output.textContent='start '+destination
  const before=await account()
  await go('/?item=product-'+index)
  ;(await wait('#buy')).click()
  const qty=index===1?2:1
  if(qty===2){
   ;(await wait('#buyQty button[aria-label="Tambah jumlah"]')).click()
   await wait('#buyQty output','2')
  }
  ;(await wait('.m3')).click()
  ;(await wait('#continue:not(:disabled)')).click()
  await wait('#qrCanvas')
  const id=new URL(frame.contentWindow.location.href).searchParams.get('order')
  expect(!!id,'missing order')
  const file=await wait('#proof:not(:disabled)')
  const dt=new DataTransfer()
  dt.items.add(new File([await (await fetch('/icon.webp')).blob()],'icon.webp',{type:'image/webp'}))
  file.files=dt.files
  await file.onchange()
  ;(await wait('#sendProof:not(:disabled)')).click()
  await wait('.payment-card','Menunggu verifikasi admin')
  expect(await account()===before,'premature points')
  const receipt=await get('admin-panel?area=order-history&id='+id)
  expect(receipt.proof&&receipt.order.status==='pending','pending state')
  expect(receipt.order.total===(qty===2?24000:12420),'amount')
  await new Promise(done=>{admin.onload=done;admin.src='/admin/?tab=orders&run='+index})
  const search=await control('#filter')
  search.value=id;search.oninput()
  ;(await control('[data-detail]')).click()
  ;(await control('#viewProof')).click()
  const button=await control('#approvePay')
  admin.contentWindow.confirm=()=>true
  const reference=crypto.randomUUID()
  ;(await control('[name=ref]')).value=reference
  ;(await control('[name=received]')).value=receipt.order.total
  const started=Date.now()
  button.click()
  await wait('#productAccess','Pembayaran berhasil')
  const elapsed=Date.now()-started
  const check=async()=>{
   const location=new URL(frame.contentWindow.location.href)
   expect(location.pathname==='/'+destination+'/'&&location.searchParams.get('order')===id,'incorrect route')
   const link=new URL((await wait('#openProduct')).href)
   if(index===0)expect(link.href===config.invite,'Canva mismatch')
   else expect(link.origin==='https://wa.me'&&link.pathname==='/'+(index===1?config.name:config.second)&&link.searchParams.get('text').includes(id),'WA mismatch')
  }
  await check()
  const after=await account()
  expect(after===before+40*qty,'incorrect points')
  const again=await fetch('/api/pay/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,choice:'paid',amount:receipt.order.total,reference})})
  expect(again.status===409&&await account()===after,'repeated credit')
  const logs=(await get('admin-panel?area=logs')).rows.filter(x=>x.Referensi==='paid/'+id)
  expect(logs.length===1&&logs[0].Poin===40*qty&&logs[0].Alasan==='Pembelian','ledger')
  await go('/akun-saya/')
  const access=await wait('.paidAccess[href*="'+id+'"]')
  await go(access.href)
  await wait('#productAccess')
  await check()
  const line=['PASS',destination,'qty',qty,'points',before,after,'ms',elapsed,'replay',again.status,'ledger',logs.length,'reopen OK'].join(' ')
  await fetch('/fixture-pass',{method:'POST',body:line})
 }
 output.textContent='PASS'
}
`
const fixture=boot+run+footer
if(!fixture.startsWith('<output>'))throw Error('fixture header')
const additions=String.raw`
 const legacy=d=>readFileSync(d+'/index.html','utf8')
 const wa=d=>legacy(d).match(/const ADMIN_WHATSAPP = '([0-9]+)'/)[1]
 const invite=legacy('status-aktif').match(/let JOIN_LINK = '([^']+)'/)[1]
 const config={name:wa('status-whatsapp'),second:wa('status-whatsapp-admin2'),invite,join:''}
 db.prepare("UPDATE admin_records SET payload=? WHERE area='contact'").run(JSON.stringify(config))
 db.prepare('INSERT INTO pay_config VALUES(1,?)').run(JSON.stringify({qris:{free:{size:1,bits:'AA=='},12420:{size:1,bits:'AA=='}},gopay:'Test',dana:'Test',bsi:'Test'}))
 for(const [i,d] of ['status-aktif','status-whatsapp','status-whatsapp-admin2'].entries()){
  db.prepare("INSERT INTO products(id,name,price,points,stock,active,method,destination) VALUES(?,?,12000,40,99,1,'direct',?)").run('product-'+i,'Local '+i,d)
 }
`
const script=test.replace('const {browser,page}=await import(\'./browser.mjs\')',"const {browser}=await import('./browser.mjs');const page="+JSON.stringify(fixture)+';'+additions)
.replace('if(req.url.startsWith("/test-result?',`if(req.url==='/fixture-pass'){const result=Buffer.concat(chunks).toString();if(/^PASS status-[a-z2-]+ qty [12] points [0-9]+ [0-9]+ ms [0-9]+ replay 409 ledger 1 reopen OK$/.test(result))console.log(result);return res.end('ok')}
 if(req.url.startsWith("/test-result?`)
const browserFile=new URL('../clean/flow-width.mjs',import.meta.url)
const widths=JSON.parse(initial.match(/for\(const width of (\[[0-9,]+\])/)[1])
for(const width of widths){
 writeFileSync(browserFile,initial.replace(JSON.stringify(widths),'['+width+']'))
 writeFileSync(dst,script.replace('./browser.mjs','./flow-width.mjs?run='+width))
 try{await import(dst.href+'?run='+width)}finally{unlinkSync(dst);unlinkSync(browserFile)}
}
