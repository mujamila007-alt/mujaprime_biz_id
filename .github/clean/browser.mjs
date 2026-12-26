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
export const page=`<output>starting</output><iframe height="850"></iframe><script>
const frame=document.querySelector('iframe'),output=document.querySelector('output')
frame.width=new URL(location.href).searchParams.get('width')
const go=url=>new Promise(done=>{frame.onload=()=>done();frame.src=url})
async function wait(selector,match=''){
 output.textContent=selector+' '+match
 for(let i=0;i<100;i++){
  const el=frame.contentDocument.querySelector(selector)
  if(el&&el.textContent.includes(match))return el
  await new Promise(r=>setTimeout(r,40))
 }
 throw Error('timeout')
}
function fits(label){
 const root=frame.contentDocument.documentElement
 if(root.scrollWidth>root.clientWidth+1){output.textContent=label+' overflow '+root.scrollWidth+'/'+root.clientWidth;throw Error('overflow')}
}
async function run(){
 await go('/')
 const root=await wait('a.card')
 fits('home')
 ;(await wait('#bubble')).click()
 await wait('#messages','Halo')
 fits('chat')
 await go(root.href)
 await go((await wait('a.card')).href)
 await wait('#putCart')
 fits('detail')
 ;(await wait('#putCart')).click()
 ;(await wait('[data-delta="1"]')).click()
 await wait('#body','8 poin')
 await go(frame.contentWindow.location.href)
 ;(await wait('[data-do="cart"]')).click()
 ;(await wait('[data-do="checkout"]')).click()
 await wait('#body','Pembayaran belum dibuka')
 ;(await wait('dialog [data-do="cart"]')).click()
 ;(await wait('[data-delta="0"]')).click()
 await wait('#body','Keranjang masih kosong')
 await go('/admin/?layout=1&tab=items')
 await wait('#filter')
 await go('/daftar/')
 await wait('.auth [name=confirm]')
 fits('registration')
 await go('/kebijakan-privasi/')
 await wait('#part-1')
 fits('privacy')
 await go('/test-session')
 await go('/akun-saya/')
 ;(await wait('#settings')).click()
 ;(await wait('[data-tab="1"]')).click()
 await wait('.swatch','Cyan')
 fits('settings')
 await go('/top-pembeli/')
 await wait('#rank','L***')
 await go('/tukar-poin/')
 await wait('#content','Local')
 await go('/')
 const group=(await wait('a.card')).href
 await go(group)
 const product=(await wait('a.card')).href
 await go(product)
 ;(await wait('#buy')).click()
 ;(await wait('#methods button','GoPay')).click()
 ;(await wait('#continue')).click()
 await wait('#clock',':')
 fits('checkout')
 ;(await wait('#cancelPay')).click()
 await wait('#body','Dibatalkan')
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
  function exportRows(){
   let exported=false
   const proto=frame.contentWindow.HTMLAnchorElement.prototype,click=proto.click
   proto.click=function(){exported=this.download==='MUJAPRIME.csv'&&this.href.startsWith('blob:')}
   get('#csv').click()
   proto.click=click
   assert(exported,'csv')
  }
  const search=q=>{get('#filter').value=q;get('#find').click()}
  await reload('#reload','refresh')
  if(tab==='overview'){
   exportRows()
   get('#fold').click()
   get('#fold').click()
   get('#contactSetup').click()
   await wait('dialog[open] form')
   get('[name=join]').value='all'
   await reload('dialog [type=submit]','save contacts')
   continue
  }
  search('nothing-matches-998')
  assert(get('#csv').disabled,'empty export')
  get('#clear').click()
  assert(!get('#filter').value,'clear')
  if(get('#orderState')){
   const state=get('#orderState')
   state.selectedIndex=1;state.onchange()
   if(tab==='orders')assert(get('#csv').disabled,'status')
   get('#clear').click()
   assert(!state.value,'reset status')
  }
  if(get('#add')){
   get('#add').click()
   get('dialog form [data-do=close]').click()
   assert(!get('dialog[open]'),'cancel')
   if(![390,1440].includes(+frame.width))continue
   get('#add').click()
   const name='UI-'+tab
   const values={name,owner:'ACCOUNT_FOR_TEST',wa:'081234567899',position:8,price:333,old_price:444,stock:5,points:4,count:4,start:'2026-01-01',end:'2026-12-31',plan:'Plan',demo:'/demo',guide:'/guide'}
   const f=get('dialog form')
   for(const [k,v] of Object.entries(values)){
    const input=f.elements.namedItem(k)
    if(input){input.value=v;if(input.oninput)input.oninput()}
   }
   if(get('#byFile')){
    get('#byUrl').click()
    get('#byFile').click()
    const dt=new DataTransfer()
    dt.items.add(new File([await (await fetch('/icon.webp')).blob()],'icon.webp',{type:'image/webp'}))
    const file=get('#picFile')
    file.files=dt.files
    await file.onchange()
    assert(get('#preview img'),'upload')
   }
   assert(f.checkValidity(),'valid form')
   await reload('dialog [type=submit]','add')
   search(name)
   assert(get('tbody').textContent.includes(name),'added')
   exportRows()
   if(get('[data-detail]')){get('[data-detail]').click();assert(get('dialog[open] .record'),'row detail');get('dialog').close()}
   get('[data-edit]').click()
   const edit=get('dialog form').elements
   edit.namedItem('name').value=name+'-edited'
   if(edit.namedItem('position'))edit.namedItem('position').value=3
   if(edit.namedItem('active'))edit.namedItem('active').value='0'
   if(edit.namedItem('status'))edit.namedItem('status').value='Nonaktif'
   if(tab==='items')assert(edit.namedItem('guide').value==='/guide'&&edit.namedItem('demo').value==='/demo','links')
   if(['products','items','rewards'].includes(tab))assert(get('#preview img')?.src.includes('/media/'),'image persistence')
   if(get('#preview button'))get('#preview button').click()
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
   exportRows()
   get('[data-detail]').click()
   assert(get('dialog[open] .record dd'),'detail')
   if(tab==='redeems')assert(get('dialog button:disabled'),'claim lock')
   get('dialog').close()
  }
 }

 if(+frame.width===1816){getLogout();await wait('.gate')}
 function getLogout(){frame.contentDocument.querySelector('#signout').click()}
 output.textContent='PASS'
}
const report=kind=>fetch("/test-result?kind="+kind+"&key="+new URL(location.href).searchParams.get("key"),{method:"POST",body:output.textContent})
const heartbeat=setInterval(()=>report("progress"),2000)
run().catch(e=>output.textContent+=" "+e.message).finally(()=>{clearInterval(heartbeat);report("complete")})
</script>`
