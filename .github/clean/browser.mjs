// Browser and server run on loopback. Use real time for canvas encoding,
// asynchronous requests and iframe reloads. A missing completion is a failure.
import {spawn} from 'node:child_process'
import {mkdtempSync} from 'node:fs'
import {rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'
export async function browser(server){
 const dirs=[]
 try {
  for(const width of [360,390,452,1366,1440,1816]){
   const dir=mkdtempSync(join(tmpdir(),'mp-ui-'))
   dirs.push(dir)
   const key=crypto.randomUUID()
   const proc=spawn('google-chrome',['--headless','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--user-data-dir='+dir,'http://127.0.0.1:8371/test-ui?width='+width+'&key='+key],{stdio:'ignore'})
   const closed=once(proc,'close')
   let timer,last='start'
   const listener=(id,result)=>{if(key===id)last=result}
   server.on('progress',listener)
   try{
    const result=await new Promise((resolve,reject)=>{
     timer=setTimeout(()=>reject(Error(width+'px timeout '+last)),80000)
     closed.then(()=>reject(Error('Chrome exited at '+last)),reject)
     server.once('complete',(id,message)=>id===key?resolve(message):reject(Error('unexpected run')))
    })
    assert.equal(result,'PASS',width+'px '+result)
    console.log(width,'PASS')
   }finally{
    clearTimeout(timer)
    server.off('progress',listener)
    proc.kill()
    await closed
   }
  }
 }finally{
  server.close()
  await Promise.all(dirs.map(dir=>rm(dir,{recursive:true,force:true,maxRetries:15,retryDelay:200})))
 }
}
export const page=`<meta charset=utf-8><output>starting</output><iframe height="850"></iframe><script>
const frame=document.querySelector('iframe'),output=document.querySelector('output')
frame.width=new URL(location.href).searchParams.get('width')
const go=url=>new Promise(done=>{frame.onload=()=>done();frame.src=url})
async function wait(selector,match=''){
 output.textContent=selector+' '+match
 for(let i=0;i<(selector==='#productAccess'?200:100);i++){
  const el=frame.contentDocument.querySelector(selector)
  if(el&&el.textContent.includes(match))return el
  await new Promise(r=>setTimeout(r,40))
 }
 throw Error('timeout '+frame.contentWindow.location.pathname+' '+frame.contentDocument.querySelector('#board h1')?.textContent)
}
function fits(label){
 const root=frame.contentDocument.documentElement
 if(root.scrollWidth>root.clientWidth+1){output.textContent=label+' overflow '+root.scrollWidth+'/'+root.clientWidth;throw Error('overflow')}
}
async function run(){
 await go('/')
 const root=await wait('a.card')
 const doc=frame.contentDocument
 const mobile=frame.contentWindow.innerWidth<=768
 const explore=await wait('.mp-cover a','Jelajahi produk')
 if(explore.pathname!=='/semua-produk/'||!doc.querySelector('.mp-cover .mp-art'))throw Error('ZIP cover')
 if(doc.querySelectorAll('#mobile>*').length!==5||doc.querySelectorAll('#strip>*').length!==6)throw Error('source navigation')
 if(mobile){
  if(!doc.querySelector('#mobile').offsetHeight||doc.querySelector('#strip').offsetHeight)throw Error('phone navigation')
  doc.querySelector('#findShop').click()
  await wait('#search.visible')
  fits('open search')
  doc.querySelector('#findShop').click()
  doc.querySelector('[data-do=menu]').click()
  await wait('dialog[open] .store-menu [data-do=theme]')
  doc.querySelector('dialog').close()
 }else if(!doc.querySelector('#strip').offsetHeight||doc.querySelector('#mobile').offsetHeight)throw Error('desktop navigation')
 fits('home')
 ;(await wait('#bubble')).click()
 await wait('#messages','Halo')
 fits('chat')
 const rootUrl=root.href
 await go('/semua-produk/?q=zzzz-no-match')
 await wait('#mpCount','0 produk')
 fits('catalog filters')
 ;(await wait('#mpReset')).click()
 await wait('#mpResults a.card')
 const sort=await wait('#mpSort')
 sort.value='desc'
 sort.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}))
 ;(await wait('#mpStock')).click()
 await wait('#mpResults a.card')
 await go(rootUrl)
 const pointsLink=await wait('.packageGrid .cardActions a','✦ +')
 const card=await wait('.packageGrid .card')
 if(pointsLink.href!==card.href||card.textContent.includes('✦')||/Lihat Detail|Details/.test(pointsLink.textContent))throw Error('package points')
 const packageName=card.querySelector('h2').textContent
 fits('collection cards')
 ;(await wait('#mpFlow')).click()
 await wait('#body','garansi')
 fits('collection guide')
 await go(rootUrl)
 await go((await wait('a.card')).href)
 await wait('#putCart')
 await wait('.packageName',packageName)
 fits('detail')
 if((await wait('.back')).href!==rootUrl)throw Error('collection return')
 const legacyItem=new URL(frame.contentWindow.location.href).searchParams.get('item')
 await go('/detail-produk.html?id='+encodeURIComponent(legacyItem))
 await wait('#putCart')
 const canonical=frame.contentWindow.location.href
 ;(await wait('#putCart')).click()
 const link=await wait('.cart-item-link')
 if(link.href!==canonical)throw Error('cart detail URL')
 await wait('#putCart','Tersimpan')
 await go(rootUrl)
 const saved=await wait('[data-save].is-saved')
 saved.click()
 await wait('.cart-item-link')
 if(JSON.parse(localStorage.getItem('mp-v4-cart'))[0].qty!==1)throw Error('duplicate card save')
 await go((await wait('.cart-item-link')).href)
 ;(await wait('#putCart','Tersimpan')).click()
 await wait('[data-delta="-1"]:disabled')
 if(JSON.parse(localStorage.getItem('mp-v4-cart'))[0].qty!==1)throw Error('duplicate detail save')
 ;(await wait('[data-delta="1"]')).click()
 await wait('#body','8 poin')
 await go(frame.contentWindow.location.href)
 ;(await wait('[data-do="cart"]')).click()
 ;(await wait('[data-do="checkout"]')).click()
 await wait('#body','Pembayaran belum dibuka')
 const held=frame.contentDocument
 if(held.querySelectorAll('.payOption').length!==4||!held.querySelector('#continue:disabled'))throw Error('hold')
 ;(await wait('.m3')).click()
 ;(await wait('#seePayment')).click()
 await wait('.qrEmpty')
 if(!held.querySelector('#proof:disabled')||!held.querySelector('#sendProof:disabled')||held.querySelector('.payInfo img'))throw Error('preview hold')
 fits('preview')
 if(!held.querySelector('[data-cart-preview]'))throw Error('cart preview scope')
 const previousCart=localStorage.getItem('mp-v4-cart')
 localStorage.removeItem('mp-v4-cart')
 await wait('#body','Keranjang masih kosong')
 await wait('#putCart','Simpan ke Keranjang')
 localStorage.setItem('mp-v4-cart',previousCart)
 await wait('#putCart','Tersimpan')
 ;(await wait('dialog .square')).click()
 ;(await wait('[data-do="cart"]')).click()
 ;(await wait('[data-do="checkout"]')).click()
 ;(await wait('.m3')).click()
 ;(await wait('#seePayment')).click()
 await wait('.qrEmpty')
 ;(await wait('#cancelPay')).click()
 await wait('.payOption[aria-pressed=true]','QRIS')
 ;(await wait('#paySummary summary')).click()
 ;(await wait('dialog [data-do="cart"]')).click()
 ;(await wait('[data-delta="0"]')).click()
 await wait('#body','Keranjang masih kosong')
 await wait('#putCart','Simpan ke Keranjang')
 await go('/admin/?layout=1&tab=items')
 await wait('#filter')
 await go('/tutorial/')
 await wait('#lessons','Panduan')
 const searchLesson=await wait('[aria-label="Cari tutorial"]')
 searchLesson.value='xyz-no-match';searchLesson.oninput()
 await wait('[role=status]','tidak ditemukan')
 fits('tutorial')
 await go('/daftar/')
 await wait('.auth [name=confirm]')
 const setImage=async(input,size)=>{
  const blob=await (await fetch('/icon.webp')).blob()
  const dt=new DataTransfer()
  dt.items.add(new File([blob,new Uint8Array(size-blob.size)],'sample.webp',{type:'image/webp'}))
  input.files=dt.files
  await input.onchange()
 }
 const testAvatar=async input=>{
  await setImage(input,2621441)
  if(input.validity.valid||!input.nextElementSibling.textContent.includes('2,5 MB'))throw Error('avatar over limit')
  await setImage(input,2621440)
  if(!input.validity.valid)throw Error('avatar exact limit')
 }
 await testAvatar(await wait('.auth input[type=file]'))
 fits('registration')
 await go('/kebijakan-privasi/')
 await wait('#part-1')
 fits('privacy')
 await go('/test-member')
 await go("/test-session")
 document.cookie="previewOnly=yes; Path=/"
 await go(root.href)
 await go((await wait('a.card')).href)
 ;(await wait('#buy')).click()
 ;(await wait('.m3')).click()
 if(frame.contentDocument.documentElement.lang!=='id')throw Error('Indonesian payment fixture')
 const pay=await wait('#continue:not(:disabled)','Bayar Sekarang')
 if(frame.contentDocument.querySelector('#seePayment')||!pay.getClientRects().length)throw Error('unexpected intermediate button')
 pay.click()
 await wait('.payment-card .qrEmpty')
 await wait('.payment-card .receipt','Local')
 if(frame.contentDocument.querySelectorAll('.receipt svg').length!==3)throw Error('receipt icons')
 if(frame.contentWindow.location.pathname!=='/payment/'||frame.contentDocument.querySelector('dialog[open]'))throw Error('payment route')
 fits('payment page')
 await new Promise(done=>{frame.onload=done;frame.contentWindow.location.reload()})
 await wait('.payment-card #proof:disabled')
 await wait('.payment-card #sendProof:disabled')
 ;(await wait('#cancelPay')).click()
 await wait('.payOption[aria-pressed=true]','QRIS')
 await go('/payment/')
 await wait('#app','tidak tersedia untuk sesi')
 document.cookie="previewOnly=; Max-Age=0; Path=/"
 await go("/test-member")

 await go('/admin/?tab=people')
 await wait('.gate','Masuk Admin')
 await wait('.gate button','Masuk ke Panel')
 if(frame.contentDocument.querySelector('.rail').offsetWidth)throw Error('login rail')
 if(frame.contentDocument.querySelectorAll('.gate input').length!==1)throw Error('admin fields')
 if(frame.contentDocument.querySelector('#listing'))throw Error('member access')
 const adminInput=await wait('.gate input[type=password]')
 adminInput.value='LOCAL_FIXTURE'
 adminInput.form.requestSubmit()
 await wait('#signout')
 await go('/test-session')
 await go('/akun-saya/')
 ;(await wait('#orderHistory > summary')).click()
 const historyLink=await wait('#orders .buyAgain')
 if(!historyLink.href.endsWith('/detail-produk.html?id='+legacyItem))throw Error('order product')
 ;(await wait('#orders summary','Local')).click()
 const english=frame.contentDocument.documentElement.lang==='en'
 await wait('#orders small',english?'Payment confirmed':'Dana dikonfirmasi')
 fits('order details')
 await go((await wait('#settings')).href)
 await wait('.prefsNav')
 if(frame.contentDocument.querySelector('#prefsSelect'))throw Error('unexpected settings dropdown')
 if(frame.contentWindow.location.pathname!=='/pengaturan/'||frame.contentDocument.querySelector('dialog[open]'))throw Error('separate settings page')
 ;(await wait('[data-tab="1"]')).click()
 await wait('.swatch','Cyan')
 fits('settings')
 for(const n of [2,3,4,5,6,0]){
  ;(await wait('[data-tab="'+n+'"]')).click()
  await wait('[data-tab="'+n+'"][aria-current="page"]')
  await wait('#pane')
  if(n===0)await testAvatar(await wait('#pane input[type=file]'))
  if(n===3){
   const again=await wait('#pane .buyAgain',english?'Buy again':'Beli lagi')
   if(again.href!==historyLink.href)throw Error('settings history')
  }
  if(n===6){
   const pwd=await wait('#passwordChange')
   for(const k of ['current','password','confirm'])pwd.elements.namedItem(k).value=crypto.randomUUID()
   pwd.requestSubmit()
   await wait('#issue',frame.contentDocument.documentElement.lang==='en'?'Check your new password':'Periksa password baru')
  }
 }
 await go((await wait('.prefsBack')).href)
 await wait('#join')
 if(frame.contentDocument.querySelector('a[href="/user-aktif/"]'))throw Error('unexpected active link')
 await go((await wait('#join')).href)
 await wait('#verifyJoin')
 await wait('#joinPage','Test')
 await wait('#joinPage','Sisa hari:')
 await go('/top-pembeli/')
 await wait('#rank','L***')
 await go('/tukar-point/')
 await wait('#content','Butuh 3 poin lagi')
 fits('reward points')
 await go('/tukar-poin/')
 await wait('#content','Local')
 await go('/')
 const group=(await wait('a.card')).href
 await go(group)
 const product=(await wait('a.card')).href
 await go(product)
 ;(await wait('#buy')).click()
 ;(await wait('.m2')).click()
 ;(await wait('#buyQty button[aria-label="Tambah jumlah"]')).click()
 await wait('#buyQty output','2')
 await wait('#bill','Rp2.402')
 await wait('.payOption[aria-pressed=true]','Bank BSI')
 if(frame.contentDocument.querySelector('#paySummary [data-do=cart]'))throw Error('direct purchase crossed into cart')
 ;(await wait('#buyQty button[aria-label="Kurangi jumlah"]')).click()
 await wait('#buyQty output','1')
 await wait('#bill','Rp1.202')
 ;(await wait('#methods button','GoPay')).click()
 ;(await wait('#continue')).click()
 await wait('#clock',':')
 await wait('.payment-card .payInfo','GoPay')
 fits('checkout')
 ;(await wait('#cancelPay')).click()
 await wait('.payment-card','Dibatalkan')
 await go(product)
 ;(await wait('#buy')).click()
 await wait('#methods .payOption')
 const choices=frame.contentDocument.querySelectorAll('.payOption')
 if(!choices[2]?.textContent.includes('Bank BSI'))throw Error('official bank')
 if(choices.length!==4||frame.contentDocument.querySelectorAll('.methodFee').length!==4)throw Error('payment choices')
 fits('method fees')
 for(const [i,ch] of choices.entries()){
  ch.click()
  await wait('#bill','Rp1.20'+i)
 }
 ;(await wait('#continue')).click()
 await wait('.receipt','Local')
 const uploadFile=async(file)=>{
  const dt=new DataTransfer()
  dt.items.add(new File([await (await fetch('/icon.webp')).blob()],'icon.webp',{type:'image/webp'}))
  file.files=dt.files
  await file.onchange()
 }
 const proof=await wait('#proof')
 await setImage(proof,15728641)
 await wait('#proofError','15 MB')
 await wait('#sendProof:disabled')
 await setImage(proof,15728640)
 await wait('#sendProof:not(:disabled)')
 await setImage(proof,15728641)
 if(!frame.contentDocument.querySelector('#previewProof').hidden||!frame.contentDocument.querySelector('#sendProof').disabled)throw Error('stale proof')
 await uploadFile(proof)
 ;(await wait('#sendProof:not(:disabled)')).click()
 await wait('.payment-card','Menunggu verifikasi')
 if((await fetch('/api/admin-proof?id=local',{credentials:'omit'})).status!==404)throw Error('proof privacy')
 for(const tab of 'overview products sections people canva capcut vip rewards redeems items orders logs installs chat'.split(' ')){
  await go('/admin/?tab='+tab)
  await wait('#board h1')
  await wait(tab==='overview'?'#contactSetup':'#filter')
  const get=s=>frame.contentDocument.querySelector(s)
  const assert=(b,msg)=>{if(!b)throw Error(tab+' '+msg)}
  const reload=async(s,label)=>{
   output.textContent=tab+' '+label
   const errors=get('dialog[open] .err')
   if(errors)new MutationObserver(()=>output.textContent=tab+' '+label+' '+errors.textContent).observe(errors,{childList:true})
   await new Promise(done=>{frame.onload=()=>done();get(s).click()})
   await wait('#listing')
  }
  async function exportRows(selector='#csv'){
   let exported
   const proto=frame.contentWindow.HTMLAnchorElement.prototype,click=proto.click
   proto.click=function(){if(this.download==='MUJAPRIME.csv'&&this.href.startsWith('blob:'))exported=this.href}
   get(selector).click()
   proto.click=click
   assert(exported,'csv')
   const csv=await (await fetch(exported)).text()
   if(tab==='people')assert(csv.startsWith('"Nama","WhatsApp","Email","Tanggal","Poin"')&&csv.includes('WIB')&&csv.includes('local@example.invalid')===!get('#filter').value,'people CSV')
   if(tab==='overview'&&selector==='#csv')assert(csv.includes('Poin Disetujui')&&csv.includes('Menunggu Hadiah'),'summary export')
   assert(csv.includes(String.fromCharCode(13,10))&&!csv.includes('"rev"'),'CSV format')
   if(get('#filter')?.value)assert(csv.includes(get('#filter').value),'CSV selected row')
  }
  const search=q=>{get('#filter').value=q;get('#find').click()}
  const visit=async el=>new Promise(done=>{frame.onload=()=>done();el.click()})
  const rail=get('.rail'),fold=get('#fold')
  assert(rail.querySelectorAll('nav a').length===14&&!rail.querySelector('a[href^="/adminuser-aktif/"]'),'admin navigation')
  assert(fold.getAttribute('aria-expanded')==='true'&&get('.rail a span').offsetWidth&&rail.offsetWidth>200,'initial expanded rail')
  fits('expanded rail')
  fold.click()
  assert(fold.getAttribute('aria-expanded')==='false'&&rail.offsetWidth<90,'manual collapse')
  assert(!get('.rail a span').offsetWidth&&get('.rail-logo img').offsetWidth,'collapsed labels')
  fits('admin '+tab)
  fold.click()
  const active=get('.rail .current')
  assert(active&&active.href.includes('tab='+tab),'navigation')
  await visit(active)
  await wait('#listing')
  await reload('#reload','refresh')
  const summaries={sections:'Total Section',canva:'Total sisa bulan',capcut:'Total sisa bulan',vip:'Daftar manual',rewards:'Termurah',redeems:'Permintaan',orders:'Pendapatan lunas',logs:'Kredit poin',installs:'Total install',chat:'Total FAQ'}
  if(summaries[tab]){
   await wait('#listing .metrics',summaries[tab])
   fits(tab+' totals')
   if(tab==='orders')assert(get('#listing').textContent.includes('Metode')&&!get('#listing').textContent.includes('Bukti')&&!get('#listing').textContent.includes('Pembayaran'),'payment columns')
   if(tab==='canva'||tab==='capcut')assert(get('#listing').textContent.includes('Sisa hari'),'days')
  }
  if(tab==='items'){
   const parent=get('#parent')
   assert(parent.options.length===2,'two parents')
   await new Promise(done=>{frame.onload=()=>done();parent.selectedIndex=1;parent.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}))})
   await wait('#listing');assert(get('#parent')?.selectedOptions[0].textContent.includes('Alternative')&&get('#listing').textContent.includes('Belum ada item'),'switch '+get('#parent')?.selectedIndex+' '+get('#listing').textContent.slice(-65))
   const second=get('#parent')
   await new Promise(done=>{frame.onload=()=>done();second.selectedIndex=0;second.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}))})
   await wait('#listing','Local')
  }
  if(tab==='vip'){
   const rank=await wait('#rankFilter')
   rank.value='missing';rank.oninput()
   assert(get('#rankExport').disabled,'ranking search')
   rank.value='Local';rank.oninput()
   await exportRows('#rankExport')
  }
  if(tab==='overview'){
   await wait('#monthSales','2.400')
   await wait('#dashboardHealthList','Stok habis')
   assert(get('#dashboardHealthList a[href="?tab=redeems"]')&&get('#dashboardHealthList a[href="?tab=items"]'),'admin checks')
   fits('dashboard checks')
   assert(get('#enablePush')&&get('#disablePush')&&get('#pushStatus'),'device notifications')
   assert(frame.contentDocument.querySelectorAll('#weeklySales meter').length===7,'weekly chart')
   assert(get('#enableBell')&&get('#stopBell').disabled&&get('#checkInbox'),'order alert opt in')
   await exportRows('#salesCsv')
   await exportRows()
   get('#fold').click()
   get('#fold').click()
   await visit(get('.shortcuts a'))
   await wait('dialog[open] form')
   get('dialog form [data-do=close]').click()
   await go('/admin/?tab=overview')
   await wait('#contactSetup')
   await visit(get('.shortcuts a[href="?tab=items"]'))
   await wait('#parent')
   await go('/admin/?tab=overview')
   ;(await wait('#tutorialSetup')).click()
   await wait('#videoEditor #rows input')
   get('dialog').close()
   ;(await wait('#contactSetup')).click()
   await wait('dialog[open] form')
   get('[name=join]').value='all'
   await reload('dialog [type=submit]','save contacts')
   continue
  }
  search('nothing-matches-998')
  assert(get('#csv').disabled,'empty export')
  if(summaries[tab])assert(get('#listing .metrics strong').textContent==='0','filtered metrics')
  get('#clear').click()
  assert(!get('#filter').value,'clear')
  if(get('#orderState')){
   const state=get('#orderState')
   state.selectedIndex=1;state.onchange()
   if(tab==='orders')assert(get('#csv').disabled,'status')
   get('#clear').click()
   assert(!state.value,'reset status')
  }
  if(tab==='people'){
   fits('people')
   search('+62 812-3456-7898')
   assert(get('[data-detail]')&&!get('[data-detail="1"]'),'WA normalized')
   search('other@example.invalid')
   await exportRows()
   get('#clear').click()
   assert(get('.resetBox')&&get('.metrics strong').textContent==='2','people summary')
   assert(get('.danger:disabled')&&get('.face'),'guard and photo')
   const reset=get('.resetBox')
   reset.elements.password.value='temporary-only'
   get('#reveal').click()
   assert(reset.elements.password.type==='text','reveal')
   get('#reveal').click()
   assert(reset.elements.password.type==='password','mask')
   reset.reset()
   get('[data-detail]').click()
   get('#fillEmail').click()
   assert(reset.elements.email.value.includes('@'),'selected member')
   reset.reset()
  }
  if(tab==='chat')assert(get('#csv').disabled&&!get('[data-detail]')&&get('#add'),'privacy and FAQ')
  if(get('#add')){
   get('#add').click()
   get('dialog form [data-do=close]').click()
   assert(!get('dialog[open]'),'cancel')
   fits(tab)
   get('#add').click()
   const name='UI-'+tab
   assert(!get('dialog form').checkValidity(),'required fields')
   const values={name,owner:'ACCOUNT_FOR_TEST',wa:'081234567899',position:8,price:333,old_price:444,stock:5,points:4,count:4,start:'2026-01-01',end:'2026-12-31',plan:'Plan',demo:'/demo',guide:'/guide'}
   const f=get('dialog form')
   if(tab==='chat')f.elements.note.value='Jawaban'
   if(tab==='canva'||tab==='capcut'){
    await wait('#members option')
    f.elements.owner.value=values.owner
    f.elements.owner.onchange()
    assert(f.elements.email.value.includes('@'),'member lookup')
   }
   for(const [k,v] of Object.entries(values)){
    const input=f.elements.namedItem(k)
    if(input){input.value=v;if(input.oninput)input.oninput()}
   }
   if(get('#byFile')){
    get('#byUrl').click()
    const input=get('#picUrl')
    input.value='https://example.invalid/fixture.webp'
    input.oninput()
    assert(get('#preview img')?.src===input.value,'URL preview')
    get('#preview button').click()
    get('#byFile').click()
    await uploadFile(get('#picFile'))
    assert(get('#preview img'),'upload')
   }
   assert(f.checkValidity(),'valid form')
   await reload('dialog [type=submit]','add')
   search(name)
   assert(get('tbody').textContent.includes(name),'added')
   await exportRows()
   if(tab==='products'||tab==='items'){
    for(const [column,value] of [['position','6'],['stock','9'],['sold','2']]){
     get('[data-column="'+column+'"]').click()
     const entry=get('dialog form').elements.namedItem(column)
     entry.value='-1'
     assert(!entry.checkValidity(),'reject negative')
     entry.value=value
     await reload('dialog [type=submit]',column)
     search(name)
     assert(get('[data-column="'+column+'"]').textContent.trim()===value,'persist '+column)
    }
   }
   if(tab==='chat'){
    const faq=await (await fetch('/api/faq')).json()
    assert(faq.rows.some(x=>x.name===name&&x.note==='Jawaban'),'FAQ published')
   }
   if(tab==='canva'||tab==='capcut'){
    assert(get('[data-month]'),'monthly usage')
    frame.contentWindow.confirm=()=>true
    await reload('[data-month]','advance month')
    search(name)
    assert(get('tbody').textContent.includes('1 / 12'),'month saved')
   }
   if(tab==='sections'){
    const slides=await (await fetch('/api/banners')).json()
    assert(slides.slides.some(x=>x[1]===name),'public banner')
   }
   if(get('[data-detail]')){get('[data-detail]').click();assert(get('dialog[open] .record'),'row detail');get('dialog').close()}
   get('[data-edit]').click()
   const edit=get('dialog form').elements
   edit.namedItem('name').value=name+'-edited'
   if(edit.namedItem('position'))edit.namedItem('position').value=3
   if(edit.namedItem('active'))edit.namedItem('active').value='0'
   if(edit.namedItem('status'))edit.namedItem('status').value='Nonaktif'
   if(tab==='items')assert(edit.namedItem('guide').value==='/guide'&&edit.namedItem('demo').value==='/demo','links')
   if(['products','items','rewards'].includes(tab))assert(get('#preview img')?.src.includes('/media/'),'image persistence')
   if(get('#preview button')){
    const old=get('#preview img').src
    get('#preview button').click()
    await uploadFile(get('#picFile'))
    assert(get('#preview img').src!==old,'replace')
   }
   await reload('dialog [type=submit]','edit')
   search(name+'-edited')
   assert(get('tbody').textContent.includes(name+'-edited'),'edited')
   frame.contentWindow.confirm=()=>false
   get('[data-delete]').click()
   frame.contentWindow.confirm=()=>true
   await reload('[data-delete]','delete')
   search(name)
   assert(get('#csv').disabled,'deleted')
  }else if(tab==='chat'){
   assert(get('#csv').disabled&&!get('[data-detail]'),'privacy')
  }else{
   await exportRows()
   get('[data-detail]').click()
   if(tab!=='orders')assert(get('dialog[open] .record dd'),'detail')
   if(tab==='orders'){
    await wait('#historyBox','confirmed')
    const img=await wait('#historyBox img')
    await img.decode()
    assert(img.naturalWidth>0,'proof')
   }
   if(tab==='redeems'){
    assert(get('dialog button:disabled'),'claim lock')
    get('dialog').close()
    const toggle=()=>fetch('/test-review',{method:'POST'})
    await toggle()
    await reload('#reload','open local review')
    for(const [id,choice] of [['approval','approved'],['rejection','cancelled']]){
     search(id)
     get('[data-detail]').click()
     frame.contentWindow.confirm=()=>true
     await reload('[data-choice="'+choice+'"]',choice)
     search(id)
     assert(get('tbody').textContent.includes(choice),'claim decision')
    }
    await toggle()
   }
   get('dialog').close()
  }
 }

 if(+frame.width===1816){
  await fetch('/test-direct')
  await go(product)
  ;(await wait('#buy')).click()
  ;(await wait('.m3')).click()
  ;(await wait('#continue:not(:disabled)')).click()
  await wait('#qrCanvas')
  if(frame.contentWindow.location.pathname!=='/payment/'||!frame.contentWindow.location.search.includes('order='))throw Error('live order navigation')
  await new Promise(done=>{frame.onload=done;frame.contentWindow.location.reload()})
  await wait('#qrCanvas')
  const receiptName=(await wait('.packageRow strong')).textContent.split(' × ')[0]
  frame.width=390
  await uploadFile(await wait('#proof:not(:disabled)'))
  const verify=await wait('#sendProof:not(:disabled)')
  const started=performance.now()
  verify.click()
  const checking=await wait('#checkingPayment[role=status]','Memeriksa pembayaran')
  if(!verify.disabled||!verify.closest('.payment-card').inert||!checking.getClientRects().length)throw Error('verification lock')
  verify.click()
  fits('payment loading')
  await new Promise(done=>setTimeout(done,2300))
  if(!checking.isConnected||frame.contentWindow.location.pathname!=='/payment/')throw Error('loading ended early')
  await wait('#productAccess','Pembayaran berhasil')
  if(performance.now()-started<3000||frame.contentDocument.querySelector('#checkingPayment'))throw Error('verification timing')
  const accessTitle=await wait('#productAccess h1',receiptName)
  if(!receiptName||accessTitle.textContent!==receiptName)throw Error('order package mismatch')
  const join=frame.contentDocument.querySelector('#openProduct')
  if(join||!frame.contentDocument.querySelector('#activateCanva input[name=email]')||!frame.contentDocument.querySelector('#activateCanva input[name=wa]'))throw Error('Canva activation gate')
  const paidUrl=new URL(frame.contentWindow.location.href)
  if(paidUrl.pathname!=='/status-aktif/'||!paidUrl.searchParams.get('order'))throw Error('incorrect proof route')
  for(const width of [360,390,452,1366,1440,1816]){
   frame.width=width
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
   fits('automatic access '+width)
  }
  await go('/payment/'+paidUrl.search)
  await wait('#productAccess','Pembayaran berhasil')
  if(frame.contentWindow.location.href!==paidUrl.href||frame.contentDocument.querySelector('#awaitingReview,#proof'))throw Error('automatic access')
  await go(paidUrl.href)
  await wait('#productAccess','Pembayaran berhasil')
  if(frame.contentWindow.location.pathname!=='/status-aktif/')throw Error('incorrect paid route')
  fits('paid order')
  await go('/akun-saya/')
  const access=await wait('.paidAccess')
  await go(access.href)
  await wait('#productAccess')
  await go('/admin/?tab=orders')
  await wait('#listing','paid')
  await wait('[data-detail]:enabled svg')
  ;(await wait('[data-detail]')).click()
  await wait('#historyBox img')
  if(frame.contentDocument.querySelector('#approvePay,#rejectPay'))throw Error('already processed')
  frame.contentDocument.querySelector('dialog').close()
  getLogout();await wait('.gate')
 }
 function getLogout(){frame.contentDocument.querySelector('#signout').click()}
 output.textContent='PASS'
}
const report=kind=>fetch("/test-result?kind="+kind+"&key="+new URL(location.href).searchParams.get("key"),{method:"POST",body:output.textContent})
const heartbeat=setInterval(()=>report("progress"),2000)
run().catch(e=>output.textContent+=" "+e.message).finally(()=>{clearInterval(heartbeat);report("complete")})
</script>`
