import test from 'node:test';
import assert from 'node:assert/strict';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.classList={add:()=>this.open=true,remove:()=>this.open=false};}
 append(...children){this.children.push(...children);}
 attributes=[];dataset={};
 cloneNode(){const x=new Element(this.tag);x.id=this.id;x.append(...this.children.map(c=>c.cloneNode()));return x}
 removeAttribute(k){delete this[k]}
 setAttribute(k,v){this[k]=v}
 addEventListener(){}
 showModal(){this.open=true}
 close(){this.open=false}
 querySelectorAll(){return this.children.flatMap(x=>[x,...x.querySelectorAll()])}
 querySelector(s){return this.querySelectorAll().find(x=>s===x.tag||s==='dialog[open]'&&x.tag==='dialog'&&x.open||s==='[data-field="'+x.dataset.field+'"]'&&x.dataset.field)}
 prepend(child){this.children.unshift(child);}
 replaceChildren(){this.children=[];}
 get content(){return [this.textContent,...this.children.map(x=>x.content)].join(' ');}
}
test('separate member view, privacy on clear and no stale history',async()=>{
 const main=new Element('main');
 const template=new Element('div')
 for(const id of ['profileAvatar','profileName','memberSinceText','userPoin','infoName','infoWa','infoEmail','infoDate']){
  const field=new Element('span');field.id=id;template.append(field)
 }
 template.append(new Element('button'))
 global.document={body:new Element('body'),querySelector:s=>s==='main.container'?main:template,createElement:tag=>new Element(tag)};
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
 assert.match(view.content,/Demo/);
 view.children[1].querySelector('button').onclick();
 const dialog=view.querySelector('dialog[open]');
 assert.ok(dialog);
 dialog.querySelectorAll().find(x=>x.textContent==='Keluar dari Akun').onclick();
 assert.equal(dialog.open,false);
 assert.equal(view.hidden,true);
 assert.equal(main.open,false);
 assert.equal(view.children.length,0);
});
