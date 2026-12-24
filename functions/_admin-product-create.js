import {compileMetadataPatch,metadataStatements} from "./_admin-metadata-patch.js";
export function createStatements(id,v){
 if(!/^mp_[a-f0-9]{32}$/.test(id)||!v||Object.keys(v).sort().join(",")!=="name,patch,price,stock")throw Error("fields");
 if(typeof v.name!=="string"||!v.name.trim()||v.name.length>200||/[\x00-\x1f<>]/.test(v.name))throw Error("name");
 for(const n of [v.price,v.stock])if(!Number.isSafeInteger(n)||n<0||n>1000000000)throw Error("number");
 const patch={category:"Produk",productType:"direct",...v.patch,active:0};
 compileMetadataPatch(patch);
 return [{sql:"SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND tbl_name IN ('products','catalog_details','categories')) THEN 1 ELSE abs(-9223372036854775808) END",args:[]},
 {sql:"INSERT INTO products(id,name,kind,price,stock,active) VALUES(?,?,?,?,?,0)",args:[id,v.name.trim(),"direct",v.price,v.stock]},
 {sql:"INSERT INTO catalog_details(product,position,sold,reward,public_fields) VALUES(?,0,0,0,'{}')",args:[id]},
 ...metadataStatements(id,patch),
 {sql:"SELECT CASE WHEN EXISTS(SELECT 1 FROM products WHERE id=? AND name=? AND price=? AND stock=? AND active=0) THEN 1 ELSE abs(-9223372036854775808) END",args:[id,v.name.trim(),v.price,v.stock]}];
}
export function createBatch(id,v){
 const arg=x=>x===null?{type:"null"}:typeof x==="number"?{type:Number.isInteger(x)?"integer":"float",value:Number.isInteger(x)?String(x):x}:{type:"text",value:x};
 const steps=[{stmt:{sql:"BEGIN IMMEDIATE"}}];
 for(const s of createStatements(id,v))steps.push({condition:{type:"ok",step:steps.length-1},stmt:{sql:s.sql,args:s.args.map(arg)}});
 const commit=steps.length;steps.push({condition:{type:"ok",step:commit-1},stmt:{sql:"COMMIT"}});
 steps.push({condition:{type:"and",conds:[{type:"ok",step:0},{type:"not",cond:{type:"ok",step:commit}}]},stmt:{sql:"ROLLBACK"}});
 return {steps,commit};
}
