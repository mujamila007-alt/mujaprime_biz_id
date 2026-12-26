export async function api(data){
 const r=await fetch('/api/shop'+(typeof data==='string'?data:''),{
  cache:'no-store',credentials:'same-origin',
  ...(typeof data==='object'?{method:'POST',headers:{'Content-Type':'application/json','X-Muja-Google':'1'},body:JSON.stringify(data)}:{})
 });
 const result=await r.json();
 if(!r.ok||!result.ok)throw Error('Permintaan tidak berhasil');
 return result;
}
export function node(parent,tag,text){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
}
export const product=new URLSearchParams(location.search).get('produk');
export const query=id=>'?product='+encodeURIComponent(id||'');
