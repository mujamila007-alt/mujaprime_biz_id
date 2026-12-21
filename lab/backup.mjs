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
