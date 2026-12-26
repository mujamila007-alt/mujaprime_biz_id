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
    const {stdout}=await promisify(execFile)('google-chrome',['--headless','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--user-data-dir='+dir,'--virtual-time-budget=15000','--dump-dom','http://127.0.0.1:8371/test-ui?width='+width],{timeout:40000})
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
async function run(){
 await go('/')
 const root=await wait('a.card')
 await go(root.href)
 await go((await wait('a.card')).href)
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
 output.textContent='PASS'
}
run()
</script>`
