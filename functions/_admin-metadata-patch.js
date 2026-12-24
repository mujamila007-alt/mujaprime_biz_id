// Metadata patch compiler. Not exposed as an API until atomic integration is tested.
export function compileMetadataPatch(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("input");
 const product=[],detail=[],json=[];
 const text=(v,n)=>{if(typeof v!=="string"||v.length>n||/[\x00-\x1f<>]/.test(v))throw Error("text");return v;};
 const integer=(v,max)=>{if(!Number.isSafeInteger(v)||v<0||v>max)throw Error("integer");return v;};
 for(const [k,v] of Object.entries(input)){
 switch(k){
 case "image":{if(typeof v!=="string"||v.length>1600000||!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(v))throw Error("image");const b=atob(v.split(",")[1]);const mime=v.slice(11,v.indexOf(";"));if(!(mime==="png"&&b.startsWith("\x89PNG\r\n\x1a\n")||mime==="jpeg"&&b.startsWith("\xff\xd8\xff")||mime==="gif"&&/^GIF8[79]a/.test(b)||mime==="webp"&&b.startsWith("RIFF")&&b.slice(8,12)==="WEBP"))throw Error("image signature");detail.push(["public_image",v]);break;}
 case "description":product.push(["description",text(v,10000)]);break;
 case "active":product.push(["active",integer(v,1)]);break;
 case "oldPrice":detail.push(["old_price",v===null?null:integer(v,1000000000)]);break;
 case "discount":detail.push(["discount",integer(v,100)]);break;
 case "poinReward":detail.push(["reward",integer(v,1000000000)]);break;
 case "rating":if(typeof v!=="number"||!Number.isFinite(v)||v<0||v>5)throw Error("rating");json.push(["rating",v]);break;
 case "productType":if(!["direct","collection","collection2"].includes(v))throw Error("type");product.push(["kind",v]);json.push([k,v]);break;
 case "groupName":json.push([k,text(v,200)]);break;
 case "category":{const name=text(v,200).trim();if(!name)throw Error("category");product.push(["category",name]);break;}
 default:throw Error("field");
 }}
 if(!product.length&&!detail.length&&!json.length)throw Error("empty");
 return {product,detail,json};
}

export function metadataStatements(id,input){
 if(typeof id!=="string"||!/^[A-Za-z0-9_-]{1,220}$/.test(id))throw Error("id");
 const p=compileMetadataPatch(input),out=[];
 const assert=(sql,args)=>out.push({sql:"SELECT CASE WHEN ("+sql+") THEN 1 ELSE abs(-9223372036854775808) END",args});
 assert("EXISTS(SELECT 1 FROM products WHERE id=?) AND EXISTS(SELECT 1 FROM catalog_details WHERE product=?) AND NOT EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND tbl_name IN ('products','catalog_details','categories'))",[id,id]);
 if(input.category!==undefined){
 const name=p.product.find(x=>x[0]==="category")[1];
 out.push({sql:"INSERT INTO categories(id,name,position) VALUES(lower(hex(randomblob(16))),?,0) ON CONFLICT(name) DO NOTHING",args:[name]});
 out.push({sql:"UPDATE catalog_details SET category_id=(SELECT id FROM categories WHERE name=?) WHERE product=?",args:[name,id]});
 }
 for(const [column,value] of p.product)out.push({sql:"UPDATE products SET "+column+"=? WHERE id=?",args:[value,id]});
 for(const [column,value] of p.detail)out.push({sql:"UPDATE catalog_details SET "+column+"=? WHERE product=?",args:[value,id]});
 for(const [key,value] of p.json)out.push({sql:"UPDATE catalog_details SET public_fields=json_set(public_fields,?,json(?)) WHERE product=?",args:["$."+key,JSON.stringify(value),id]});
 for(const [column,value] of p.product)assert('EXISTS(SELECT 1 FROM products WHERE id=? AND '+column+' IS ?)',[id,value]);
 for(const [column,value] of p.detail)assert('EXISTS(SELECT 1 FROM catalog_details WHERE product=? AND '+column+' IS ?)',[id,value]);
 for(const [key,value] of p.json)assert('EXISTS(SELECT 1 FROM catalog_details WHERE product=? AND json_extract(public_fields,?) IS json_extract(?,\' $\'))'.replace("' 
export function metadataBatch(id,input){
 const statements=metadataStatements(id,input);
 const arg=v=>v===null?{type:"null"}:typeof v==="number"?{type:Number.isInteger(v)?"integer":"float",value:Number.isInteger(v)?String(v):v}:{type:"text",value:v};
 const steps=[{stmt:{sql:"BEGIN IMMEDIATE"}}];
 for(const s of statements)steps.push({condition:{type:"ok",step:steps.length-1},stmt:{sql:s.sql,args:s.args.map(arg)}});
 const commit=steps.length;steps.push({condition:{type:"ok",step:commit-1},stmt:{sql:"COMMIT"}});
 steps.push({condition:{type:"and",conds:[{type:"ok",step:0},{type:"not",cond:{type:"ok",step:commit}}]},stmt:{sql:"ROLLBACK"}});
 return {steps,commit};
}
","'
export function metadataBatch(id,input){
 const statements=metadataStatements(id,input);
 const arg=v=>v===null?{type:"null"}:typeof v==="number"?{type:Number.isInteger(v)?"integer":"float",value:Number.isInteger(v)?String(v):v}:{type:"text",value:v};
 const steps=[{stmt:{sql:"BEGIN IMMEDIATE"}}];
 for(const s of statements)steps.push({condition:{type:"ok",step:steps.length-1},stmt:{sql:s.sql,args:s.args.map(arg)}});
 const commit=steps.length;steps.push({condition:{type:"ok",step:commit-1},stmt:{sql:"COMMIT"}});
 steps.push({condition:{type:"and",conds:[{type:"ok",step:0},{type:"not",cond:{type:"ok",step:commit}}]},stmt:{sql:"ROLLBACK"}});
 return {steps,commit};
}
"),[id,'$.'+key,JSON.stringify(value)]);
 if(input.category!==undefined)assert('EXISTS(SELECT 1 FROM catalog_details d JOIN categories c ON c.id=d.category_id WHERE d.product=? AND c.name=?)',[id,p.product.find(x=>x[0]==='category')[1]]);
 return out;
}
export function metadataBatch(id,input){
 const statements=metadataStatements(id,input);
 const arg=v=>v===null?{type:"null"}:typeof v==="number"?{type:Number.isInteger(v)?"integer":"float",value:Number.isInteger(v)?String(v):v}:{type:"text",value:v};
 const steps=[{stmt:{sql:"BEGIN IMMEDIATE"}}];
 for(const s of statements)steps.push({condition:{type:"ok",step:steps.length-1},stmt:{sql:s.sql,args:s.args.map(arg)}});
 const commit=steps.length;steps.push({condition:{type:"ok",step:commit-1},stmt:{sql:"COMMIT"}});
 steps.push({condition:{type:"and",conds:[{type:"ok",step:0},{type:"not",cond:{type:"ok",step:commit}}]},stmt:{sql:"ROLLBACK"}});
 return {steps,commit};
}
