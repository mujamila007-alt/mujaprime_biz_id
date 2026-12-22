// Node >=22.13. No Firestore write, production HTTP route or managed export.
import {DatabaseSync} from 'node:sqlite'
import {randomBytes, createCipheriv, createDecipheriv,createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,statSync,linkSync,unlinkSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gzipSync,gunzipSync} from 'node:zlib'

const project='shoppe-muja-prime'
const root='projects/'+project+'/databases/(default)/documents'
const base='https://firestore.googleapis.com/v1/'+root
const magic=Buffer.from('MP-FS1\n')
const maxBytes=128*1024*1024
const sum=b=>createHash('sha256').update(b).digest('hex')
function check(ok,code){if(!ok)throw Object.assign(Error(code),{reason:code})}
function relative(doc){
  check(typeof doc?.name==='string'&&doc.name.startsWith(root+'/'),'source')
  const path=doc.name.slice(root.length+1),parts=path.split('/')
  check(parts.length%2===0&&parts.every(p=>p&&p!=='.'&&p!=='..')&&
    typeof doc.updateTime==='string'&&typeof doc.createTime==='string','document')
  return path
}
async function* pages(call,limit){
  let token
  const seen=new Set()
  do{
    const result=await call(token)
    check(result&&typeof result==='object'&&!result.error,'page')
    yield result
    token=result.nextPageToken
    check(token===undefined||typeof token==='string','token')
    check(!seen.has(token)&&seen.size<limit,'pagination')
    seen.add(token)
  }while(token)
}
export async function capture(request,budget=1500,now=Date.now()){
  check(Number.isSafeInteger(budget)&&budget>0&&budget<=5000,'budget')
  const readTime=new Date(now-5000).toISOString()
  const collections=new Set(),docs=[],names=new Set()
  let remaining=budget,bytes=0
  for await(const page of pages(token=>request(base+':listCollectionIds',{
    method:'POST',body:JSON.stringify({readTime,pageSize:100,pageToken:token})
  }),20)){
    check(Array.isArray(page.collectionIds),'inventory')
    for(const id of page.collectionIds){
      check(typeof id==='string'&&id&&!id.includes('/')&&!['.','..'].includes(id)&&!collections.has(id),'collection')
      collections.add(id)
    }
  }
  for(const required of ['products','orders','registrations'])check(collections.has(required),'required-collection')
  for(const id of collections){
    for await(const page of pages(token=>{
      check(remaining>0,'budget')
      const url=new URL(base+'/'+encodeURIComponent(id))
      url.searchParams.set('recursive','true')
      url.searchParams.set('readTime',readTime)
      url.searchParams.set('pageSize',String(Math.min(50,remaining)))
      if(token)url.searchParams.set('pageToken',token)
      return request(url.href,{method:'GET'})
    },budget)){
      const rows=page.documents??[]
      check(Array.isArray(rows)&&rows.length<=remaining,'page-size')
      remaining-=Math.max(1,rows.length)
      for(const row of rows){
        const path=relative(row)
        check(path.startsWith(id+'/')&&!names.has(path),'duplicate-or-cross-collection')
        names.add(path)
        bytes+=Buffer.byteLength(JSON.stringify(row))
        check(bytes<maxBytes-65536,'size')
        docs.push(row)
      }
    }
  }
  return {version:1,project,readTime,collections:[...collections],docs}
}
export function seal(snapshot,key){
  const payload=Buffer.from(JSON.stringify(snapshot))
  check(payload.length<=maxBytes,'size')
  const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,nonce)
  cipher.setAAD(magic)
  const body=Buffer.concat([cipher.update(gzipSync(payload)),cipher.final()])
  return Buffer.concat([magic,nonce,cipher.getAuthTag(),body])
}
export function restore(file,key,inspect=()=>{}){
  check(file.subarray(0,magic.length).equals(magic),'version')
  const offset=magic.length
  const cipher=createDecipheriv('aes-256-gcm',key,file.subarray(offset,offset+12))
  cipher.setAAD(magic)
  cipher.setAuthTag(file.subarray(offset+12,offset+28))
  const bytes=gunzipSync(Buffer.concat([cipher.update(file.subarray(offset+28)),cipher.final()]),{maxOutputLength:maxBytes})
  const s=JSON.parse(bytes)
  check(s.version===1&&s.project===project&&Array.isArray(s.docs)&&Array.isArray(s.collections),'manifest')
  const db=new DatabaseSync(':memory:')
  try{
    db.exec('PRAGMA temp_store=MEMORY; CREATE TABLE documents(path TEXT PRIMARY KEY, raw TEXT NOT NULL) STRICT; BEGIN')
    const put=db.prepare('INSERT INTO documents VALUES(?,?)')
    for(const doc of s.docs){
      const path=relative(doc)
      check(s.collections.includes(path.split('/')[0]),'inventory')
      put.run(path,JSON.stringify(doc))
    }
    db.exec('COMMIT')
    check(db.prepare('PRAGMA integrity_check').get().integrity_check==='ok','integrity')
    const restored=db.prepare('SELECT raw FROM documents ORDER BY rowid').all().map(r=>JSON.parse(r.raw))
    check(sum(JSON.stringify({...s,docs:restored}))===sum(bytes),'roundtrip')
    const count=db.prepare("SELECT count(*) n FROM documents WHERE path GLOB ? AND path NOT GLOB ?")
    const counts=Object.fromEntries(['products','orders','registrations','collection_items'].map(k=>[k,count.get(k+'/*',k+'/*/*').n]))
    check(counts.products&&counts.registrations&&counts.orders,'empty-source')
    inspect(db)
    return {readTime:s.readTime,documents:restored.length,collections:s.collections.length,counts,sha256:sum(bytes)}
  }finally{db.close()}
}
export function save(snapshot,key,path){
  const tmp=path+'.'+randomBytes(8).toString('hex')+'.part'
  writeFileSync(tmp,seal(snapshot,key),{flag:'wx',mode:0o600,flush:true})
  try{
    const report=restore(readFileSync(tmp),key)
    check(report.sha256===sum(JSON.stringify(snapshot)),'mismatch')
    linkSync(tmp,path)
    return report
  }finally{unlinkSync(tmp)}
}
async function main(){
  process.umask(0o077)
  const [action,arg]=process.argv.slice(2)
  const dir=join(homedir(),'.mujaprime-backups')
  const keys=join(homedir(),'.mujaprime-keys')
  for(const p of [dir,keys]){
    mkdirSync(p,{recursive:true,mode:0o700})
    check((statSync(p).mode&0o077)===0,'permissions')
  }
  const keyPath=join(keys,'firestore-v1.key')
  if(action==='verify'){
    check(/^fs-\d+\.mpb$/.test(arg),'filename')
    return restore(readFileSync(join(dir,arg)),readFileSync(keyPath))
  }
  check(action==='backup','command')
  let key
  try{key=readFileSync(keyPath)}catch(e){
    if(e.code!=='ENOENT')throw e
    key=randomBytes(32)
    writeFileSync(keyPath,key,{flag:'wx',mode:0o600,flush:true})
  }
  check(key.length===32&&(statSync(keyPath).mode&0o077)===0,'key')
  const token=execFileSync('gcloud',['auth','print-access-token'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
  check(token.length>0,'auth')
  const snapshot=await capture(async(url,options)=>{
    const r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(25000),
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}})
    check(r.ok,'firestore-http-'+r.status)
    return r.json()
  },arg===undefined?1500:Number(arg))
  const name='fs-'+Date.now()+'.mpb'
  return {name,...save(snapshot,key,join(dir,name))}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main().then(r=>console.log('PASS',JSON.stringify(r))).catch(e=>{
    console.error('FAILED',e.reason??'check-gcloud-key-or-archive')
    process.exitCode=1
  })
}
