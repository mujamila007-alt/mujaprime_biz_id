// Pages contains only the public shell. The www route serves all dynamic requests.
import worker from './clean.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=new URL('./dist/',import.meta.url)
mkdirSync(out,{recursive:true})
const save=(path,data)=>writeFileSync(new URL(path,out),data)
let csp
for(const route of ['/','/app.js','/admin/','/akun-saya/','/daftar/','/semua-produk/']){
 const res=await worker.fetch(new Request('https://www.mujaprime.biz.id'+route),{})
 assert.equal(res.status,200)
 csp=res.headers.get('content-security-policy')
 assert.ok(csp.includes("frame-ancestors 'none'"))
 const name=route.slice(1)
 if(name.endsWith('/'))mkdirSync(new URL(name,out),{recursive:true})
 save(name+(route.endsWith('/')?'index.html':''),await res.text())
}
save('404.html','<!doctype html><html lang="id"><title>MUJAPRIME</title><a href="https://www.mujaprime.biz.id/">Kembali ke MUJAPRIME</a></html>')
save('_redirects','https://mujaprime-biz-id.pages.dev/* https://www.mujaprime.biz.id/:splat 302\n')
save('_headers','/*\n  Cache-Control: no-store\n  X-Content-Type-Options: nosniff\n  Content-Security-Policy: '+csp+'\n')
