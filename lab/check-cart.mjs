import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8')
const js=html.split('<script>')[1].split('</script>')[0]
const product={name:'Grup',id:'p',category:'Uji',kind:'group',price:0}
const child={...product,name:'Bulanan',id:'a',kind:'single',price:10000,parent:'p',available:true}
for(const mode of ['database','cache','snapshot']){
 const nodes={}
 function createElement(tag){
  return {tag,value:'',children:[],append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x}}
 }
 const document={createElement,getElementById:id=>nodes[id]??=createElement(id)}
 const fetch=async()=>Response.json({checkout:false,mode,items:[product,child,{...child,name:'Habis',id:'b',available:false}]})
 await runInNewContext(js,{document,fetch,AbortSignal})
 nodes.search.value='bulanan'
 nodes.search.oninput()
 assert.equal(nodes.grid.children.length,1)
 const [add,sold]=nodes.grid.children[0].children.at(-1).children.filter(e=>e.tag==='button')
 assert.ok(sold.disabled)
 assert.equal(add.disabled,mode==='snapshot')
 add.onclick()
 if(mode!=='snapshot'){
  add.onclick()
  assert.equal(nodes.lines.children.length,1)
  assert.match(nodes.total.textContent,/Rp10\.000/)
  nodes.lines.children[0].children[1].onclick()
  assert.equal(nodes.basket.hidden,true)
 }else assert.equal(nodes.lines,undefined)
 console.log(mode,'PASS')
}
