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
