// Local-only browser integration, no production host or credentials.
import {execFile} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {promisify} from 'node:util'
import assert from 'node:assert/strict'
export async function browser(server){
 try {
  for(const width of [360,390,452,1366,1440,1816]){
   const dir=mkdtempSync(join(tmpdir(),'mp-ui-'))
   try{
    const {stdout}=await promisify(execFile)('google-chrome',['--headless','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--user-data-dir='+dir,'--virtual-time-budget=60000','--dump-dom','http://127.0.0.1:8371/test-ui?width='+width],{timeout:80000})
    const result=stdout.match(/<output>(.*?)<\/output>/)?.[1]
    assert.equal(result,'PASS',width+'px '+result)
    console.log(width,'PASS')
   }finally{rmSync(dir,{recursive:true,force:true,maxRetries:3})}
  }
 }finally{server.close()}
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
 }

 output.textContent='PASS'
}
run()
</script>`
