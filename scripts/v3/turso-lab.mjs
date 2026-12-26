// For the disposable V3 lab only. No configurable host or fallback to production.
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {tursoExecute} from '../../functions/_turso.js';

export async function configureLab(env){
 const token=process.env.MP_V3_LAB_TOKEN;
 if(!token)throw Error('Missing isolated lab credential');
 const host='mujaprime-v3-test-20261226-mujamila.aws-ap-southeast-1.turso.io';
 const send=globalThis.fetch;
 globalThis.fetch=(url,options)=>{
  if(url!=='https://'+host+'/v2/pipeline'||options.method!=='POST')throw Error('Non-lab request blocked');
  return send(url,{...options,redirect:'error'});
 };
 env.TURSO_DATABASE_URL='libsql://'+host;
 env.TURSO_AUTH_TOKEN=token;
 const [check]=await tursoExecute(env,[{sql:`SELECT count(*) FROM products WHERE id='test-v3'
   AND EXISTS (SELECT 1 FROM v3_users WHERE id='tester' AND email='fixture@example.invalid' AND active=0)
   AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name GLOB 'v3_*')=4`}]);
 if(Number(check.response.result.rows[0][0].value)!==1)throw Error('Unexpected database fixture');
 // Only after host and fixture verification. No destructive statements or v3.sql replay.
 const sql=readFileSync(new URL('../../migrations/v3.2.sql',import.meta.url),'utf8');
 const ddl=sql.replace(/^--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean);
 if(!ddl.every(s=>/^CREATE (TABLE|INDEX) IF NOT EXISTS v32_/.test(s)))throw Error('Unexpected lab migration');
 await tursoExecute(env,ddl.map(sql=>({sql})));
 const product='ci-'+randomUUID();
 await tursoExecute(env,[
  {sql:"INSERT INTO products(id,name,price,stock,active,parent,kind) VALUES(?,'Produk Uji',10000,8,1,NULL,'direct')",args:[product]},
  {sql:"INSERT INTO catalog_details(product,reward,public_fields) VALUES(?,50,'{}')",args:[product]}
 ]);
 return product;
}

// Back up only the current run's synthetic purchase ledger. Never export users,
// session keys, credentials or images. No remote writes during restoration.
export async function verifyLedger(env,product){
 const {DatabaseSync,backup}=await import('node:sqlite');
 const {mkdtempSync,rmSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 if(!/^ci-[a-f0-9-]{36}$/.test(product))throw Error('Invalid fixture');
 const [res]=await tursoExecute(env,[{sql:`SELECT o.id,o.method,o.amount,o.state,
   length(f.jpeg),coalesce(p.delta,0) FROM v3_orders o
   LEFT JOIN v3_proofs f ON f.purchase=o.id
   LEFT JOIN v3_points p ON p.id=o.id AND p.member=o.member
   WHERE o.product=? ORDER BY o.id`,args:[product]}]);
 const rows=res.response.result.rows.map(row=>row.map(x=>x.type==='integer'?Number(x.value):x.value));
 if(rows.length!==8)throw Error('Unexpected lab order count');
 const dir=mkdtempSync(join(tmpdir(),'mp32-')),file=join(dir,'ledger.sqlite');
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(`CREATE TABLE ledger(id TEXT PRIMARY KEY, method TEXT NOT NULL, amount INTEGER NOT NULL,
   state TEXT NOT NULL, proofBytes INTEGER NOT NULL CHECK(proofBytes>0),
   points INTEGER NOT NULL CHECK((state='paid' AND points=50) OR (state='review' AND points=0))) STRICT`);
  const insert=db.prepare('INSERT INTO ledger VALUES (?,?,?,?,?,?)');
  for(const row of rows)insert.run(...row);
  await backup(db,file);
  const restored=new DatabaseSync(file,{readOnly:true});
  try{
   const copy=restored.prepare('SELECT * FROM ledger ORDER BY id').all().map(r=>Object.values(r));
   if(restored.prepare('PRAGMA integrity_check').get().integrity_check!=='ok' ||
     JSON.stringify(copy)!==JSON.stringify(rows) ||
     copy.filter(r=>r[3]==='paid').length!==2 ||
     ['qris','dana','gopay','bsi'].some(m=>copy.filter(r=>r[1]===m&&r[2]===(m==='qris'?10452:10000)).length!==2))
     throw Error('Lab ledger verification failed');
   console.log('Lab ledger restored: 8 orders, 8 proofs referenced, 2 paid, 100 points, integrity OK');
  }finally{restored.close()}
 }finally{db.close();rmSync(dir,{recursive:true,force:true})}
}
