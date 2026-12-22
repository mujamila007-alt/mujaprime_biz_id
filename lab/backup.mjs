import {backup,DatabaseSync} from 'node:sqlite'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {createCipheriv,createDecipheriv,randomBytes,createHash} from 'node:crypto'
function temporary(fn){
 const dir=mkdtempSync(tmpdir()+'/mp-')
 return Promise.resolve().then(()=>fn(dir+'/temp.sqlite')).finally(()=>rmSync(dir,{force:true,recursive:true}))
}
export async function packSandbox(db,key){
 return temporary(async file=>{
 await backup(db,file)
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
 const data=Buffer.concat([iv,cipher.update(readFileSync(file)),cipher.final(),cipher.getAuthTag()])
 return {data,checksum:createHash('sha256').update(data).digest('hex')}
 })
}
export async function verifySandbox({data,checksum},key){
 if(createHash('sha256').update(data).digest('hex')!==checksum)throw Error('Checksum')
 const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12))
 cipher.setAuthTag(data.subarray(-16))
 return temporary(file=>{
 writeFileSync(file,Buffer.concat([cipher.update(data.subarray(12,-16)),cipher.final()]),{mode:0o600})
 const db=new DatabaseSync(file,{readOnly:true})
 try{
 if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').get())throw Error('Integrity')
 return db.prepare('SELECT count(*) AS n,sum(amount) AS total FROM orders').get()
 }finally{db.close()}
 })
}

// Synthetic SQLite only. Storage is injected by the job, never selected by an HTTP request.
// The caller must persist the returned manifest separately from the private object.
export async function checkArchive(store,manifest,key){
 const {path,checksum}=manifest
 if(!/^sandbox-private\/sqlite\/[a-f0-9]{64}\.bin$/.test(path)||path!=='sandbox-private/sqlite/'+checksum+'.bin')throw Error('Invalid manifest')
 const object=await store.get(path)
 if(!object||!Number.isSafeInteger(object.size)||object.size<28||object.size>32*1024*1024)throw Error('Archive unavailable')
 const data=Buffer.from(await object.arrayBuffer())
 if(data.length!==object.size)throw Error('Incomplete archive')
 return verifySandbox({data,checksum},key)
}
export async function archiveSandbox(db,key,{scope,privateStore}){
 if(scope!=='staging'||!privateStore||!Buffer.isBuffer(key)||key.length!==32)throw Error('Disabled')
 const {data,checksum}=await packSandbox(db,key)
 if(data.length>32*1024*1024)throw Error('Sandbox size limit')
 const path='sandbox-private/sqlite/'+checksum+'.bin'
 const manifest={path,checksum}
 const result=await privateStore.put(path,data,{
  onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/octet-stream',cacheControl:'private, no-store'}
 })
 if(!result)throw Error('Archive not written')
 const totals=await checkArchive(privateStore,manifest,key)
 return {manifest,totals}
}
