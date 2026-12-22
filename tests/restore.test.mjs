import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync,backup} from 'node:sqlite'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {checkRestore} from '../operations/check-restore.mjs'
test('restored SQLite snapshot matches, same totals with changed prices fail',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'mp-check-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const src=join(dir,'source'),dst=join(dir,'restore')
  const db=new DatabaseSync(src)
  for(const p of ['lab/schema.sql','operations/business.sql'])db.exec(readFileSync(new URL('../'+p,import.meta.url),'utf8'))
  db.exec("INSERT INTO products(id,name,price,stock,active,kind) VALUES('a','A',100,1,1,'single'),('b','B',200,1,1,'single')")
  await backup(db,dst)
  db.close()
  assert.equal(checkRestore(src,dst).rows,2)
  assert.throws(()=>checkRestore(src,src),/Same file/)
  const restored=new DatabaseSync(dst)
  restored.exec('UPDATE products SET price=300-price')
  restored.close()
  assert.throws(()=>checkRestore(src,dst),/mismatch/)
})
