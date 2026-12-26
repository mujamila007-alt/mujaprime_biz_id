import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import {randomUUID} from 'node:crypto';
export const env={MP_V3:'true',MP_V3_PAYMENTS:'true',MP_V3_MANAGE:'true',TRANSACTION_HOLD:'false',AUTH_SECRET:randomUUID(),ADMIN_PASSWORD:randomUUID(),TURSO_DATABASE_URL:'libsql://offline.invalid',TURSO_AUTH_TOKEN:randomUUID()};
export const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE products(id TEXT PRIMARY KEY,name TEXT,price INTEGER,stock INTEGER,active INTEGER,parent TEXT,kind TEXT);
CREATE TABLE catalog_details(product TEXT PRIMARY KEY,reward INTEGER,public_fields TEXT);
INSERT INTO products VALUES('p','Produk Uji',10000,8,1,NULL,'direct');
INSERT INTO catalog_details VALUES('p',50,'{}');`);
db.exec(readFileSync(new URL('../migrations/v3.sql',import.meta.url),'utf8'));
db.exec('UPDATE v3_methods SET enabled=1');
export async function transport(url,options){
 if(!url.startsWith('https://offline.invalid/'))throw Error('network disabled');
 const stmt=JSON.parse(options.body).requests[0].stmt;
 const q=db.prepare(stmt.sql);
 const rows=q.all(...stmt.args.map(x=>x.type==='integer'?Number(x.value):x.value??null));
 const cols=q.columns();
 const result={cols,rows:rows.map(row=>cols.map(({name})=>({type:typeof row[name]==='number'?'integer':'text',value:row[name]})))};
 return Response.json({results:[{response:{result}}]});
}
db.exec(readFileSync(new URL('../migrations/v3.2.sql',import.meta.url),'utf8'));
