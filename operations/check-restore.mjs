// Compare two independent, offline SQLite snapshots. Never log rows or hashes.
import {DatabaseSync} from 'node:sqlite'
import {statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const required=['users','identities','products','orders','ledger','payment_events','vouchers','cart_items','categories','catalog_details','business_settings']
function manifest(path){
  const db=new DatabaseSync(path,{readOnly:true})
  try{
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; BEGIN')
    if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').get())throw Error('Integrity')
    const schema=db.prepare("SELECT type,name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name").all()
    const tables=schema.filter(x=>x.type==='table').map(x=>x.name)
    if(required.some(k=>!tables.includes(k)))throw Error('Incomplete schema')
    const hash=createHash('sha256').update(JSON.stringify(schema))
    let count=0
    for(const table of tables){
      if(!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(table))throw Error('Unexpected table')
      const cols=db.prepare('SELECT cid FROM pragma_table_info(?) WHERE pk>0 ORDER BY pk').all(table)
      if(!cols.length)throw Error('No primary key')
      const stmt=db.prepare('SELECT * FROM "'+table+'" ORDER BY '+cols.map(c=>c.cid+1).join(','))
      stmt.setReadBigInts(true)
      hash.update(JSON.stringify(table))
      for(const row of stmt.iterate()){
        const fields=Object.values(row).map(v=>[typeof v,typeof v==='bigint'?String(v):v])
        hash.update(JSON.stringify(fields))
        count++
      }
    }
    if(!db.prepare('SELECT 1 FROM products LIMIT 1').get())throw Error('Empty catalog')
    return {count,tables:tables.length,digest:hash.digest('hex')}
  }finally{db.close()}
}
export function checkRestore(source,restored){
  const a=statSync(source),b=statSync(restored)
  if(a.dev===b.dev&&a.ino===b.ino)throw Error('Same file')
  const before=manifest(source),after=manifest(restored)
  if(before.digest!==after.digest||before.count!==after.count)throw Error('Restore mismatch')
  return {tables:before.tables,rows:before.count}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log('PASS',checkRestore(...process.argv.slice(2)))}
  catch{console.error('FAILED: restore comparison');process.exitCode=1}
}
