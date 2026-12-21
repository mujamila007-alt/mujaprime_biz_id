import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const js=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0]
function element(){return {value:'',children:[],append(...e){this.children.push(...e)},replaceChildren(...e){this.children=e},remove(){this.removed=true}}}
for(const mode of ['offline','slow','online']){
 const nodes={},imgs=[]
 let light=false
 const document={body:{classList:{toggle(){light=!light}}},getElementById(id){return nodes[id]??=element()},createElement:element}
 const fetch=async(url,opts)=>{
 assert.equal(url,'/api/mp-catalog')
 if(mode==='slow')await new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('timeout'))))
 if(mode==='offline')throw Error()
 return Response.json({items:[{name:'Belajar',image:'https://example.invalid/p.webp',price:1000,category:'Uji'}]})
 }
 const timer=setTimeout(()=>{throw Error('hang')},4000)
 await runInNewContext(js,{document,fetch,AbortSignal,Image:function(){const img=element();imgs.push(img);return img}})
 clearTimeout(timer)
 assert.equal(nodes.grid.children.length,mode==='online'?1:3)
 nodes.search.value='belajar';nodes.search.oninput();assert.equal(nodes.grid.children.length,1)
 nodes.theme.onclick();assert.ok(light)
 if(mode==='online'){imgs[0].onerror();assert.ok(imgs[0].removed)}
 console.log(mode,'PASS')
}
