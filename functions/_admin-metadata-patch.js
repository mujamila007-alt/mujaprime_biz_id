// Metadata patch compiler. Not exposed as an API until atomic integration is tested.
export function compileMetadataPatch(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("input");
 const product=[],detail=[],json=[];
 const text=(v,n)=>{if(typeof v!=="string"||v.length>n||/[\x00-\x1f<>]/.test(v))throw Error("text");return v;};
 const integer=(v,max)=>{if(!Number.isSafeInteger(v)||v<0||v>max)throw Error("integer");return v;};
 for(const [k,v] of Object.entries(input)){
 switch(k){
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
