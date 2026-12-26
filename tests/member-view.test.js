import test from 'node:test';
import assert from 'node:assert/strict';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.classList={add:()=>this.open=true,remove:()=>this.open=false};}
 append(child){this.children.push(child);}
 prepend(child){this.children.unshift(child);}
 replaceChildren(){this.children=[];}
 get content(){return [this.textContent,...this.children.map(x=>x.content)].join(' ');}
}
test('separate member view, privacy on clear and no stale history',async()=>{
 const main=new Element('main');
 global.document={querySelector:()=>main,createElement:tag=>new Element(tag)};
 const {show,clear}=await import('../akun-saya/member.js');
 const view=main.children[0];
 show({name:'Rani',email:'rani@example.test',accountStatus:'active',historicalPoints:0,historicalBalance:999999,orders:[{amount:15000,product:'Paket',created:1798000000,state:'paid'}]},clear);
 assert.equal(main.open,true);
 assert.match(view.content,/rani@example.test/);
 assert.match(view.content,/Rp15.000/);
 assert.match(view.content,/Lunas/);
 assert.doesNotMatch(view.content,/999999/);
 show({name:'Demo',orders:null},clear,true);
 assert.doesNotMatch(view.content,/Rani|Paket|rani@example/);
 assert.match(view.content,/Riwayat belum tersedia/);
 view.children[0].children.at(-1).onclick();
 assert.equal(view.hidden,true);
 assert.equal(main.open,false);
 assert.equal(view.children.length,0);
});
