import test from 'node:test';
import assert from 'node:assert/strict';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.attrs={};this.handlers={};this.className='';this.classList={add:x=>{this.className=[...new Set(this.className.split(' ').filter(Boolean).concat(x))].join(' ');this.open=true;},remove:x=>{this.className=this.className.split(' ').filter(c=>c!==x).join(' ');this.open=false;}};}
 append(...children){for(const child of children){this.children.push(child);child.parent=this;}}
 prepend(child){this.children.unshift(child);child.parent=this;}
 replaceChildren(){this.children=[];}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 get id(){return this.attrs.id||'';}
 set id(x){this.attrs.id=x;}
 get attributes(){return Object.entries(this.attrs).map(([name,value])=>({name,value}));}
 setAttribute(name,value){this.attrs[name]=value;}
 removeAttribute(name){delete this.attrs[name];}
 addEventListener(name,handler){this.handlers[name]=handler;}
 showModal(){this.dialogOpen=true;}
 close(){this.dialogOpen=false;this.handlers.close?.();}
 cloneNode(deep){const x=new Element(this.tag);x.textContent=this.textContent;x.attrs={...this.attrs};x.dataset={...this.dataset};x.className=this.className;if(deep)this.children.forEach(c=>x.append(c.cloneNode(true)));return x;}
 querySelectorAll(selector){
  const match=x=>selector==='*'||selector==='dialog[open]'&&x.tag==='dialog'&&x.dialogOpen||selector.startsWith('.')&&x.className.split(' ').includes(selector.slice(1))||selector.startsWith('[data-field="')&&x.dataset.field===selector.slice(13,-2)||x.tag===selector;
  return this.children.flatMap(c=>[...(match(c)?[c]:[]),...c.querySelectorAll(selector)]);
 }
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 get content(){return [this.textContent,...this.children.map(x=>x.content)].join(' ');}
}
const element=(tag,id='',value='')=>{const x=new Element(tag);if(id)x.id=id;x.textContent=value;return x;};
test('separate member view, privacy on clear and no stale history',async()=>{
 const main=new Element('main'),body=new Element('body'),hero=element('section'),actions=element('section'),personal=element('section');
 hero.className='hero-profile';actions.className='quick-actions-grid';personal.className='section-card';
 for(const id of ['profileAvatar','profileName','memberSinceText','userPoin'])hero.append(element('span',id,'Stale template'));
 const settings=element('button');settings.setAttribute('onclick','legacySettings()');actions.append(settings);
 for(const id of ['infoName','infoWa','infoEmail','infoDate'])personal.append(element('span',id,'Stale template'));
 const templates={'main.container':main,'#registeredState .hero-profile':hero,'#registeredState .quick-actions-grid':actions,'#registeredState .section-card':personal};
 global.document={querySelector:selector=>templates[selector],createElement:tag=>new Element(tag),body};
 const {show,clear}=await import('../akun-saya/member.js');
 const view=main.children[0];
 show({name:'Rani',email:'rani@example.test',accountStatus:'active',historicalPoints:0,historicalBalance:999999,orders:[{amount:15000,product:'Paket',created:1798000000,state:'paid'}]},clear);
 assert.equal(main.open,true);
 assert.match(view.content,/rani@example.test/);assert.match(view.content,/Rp15.000/);assert.match(view.content,/Lunas/);
 assert.doesNotMatch(view.content,/999999/);
 show({name:'Demo',email:'demo@example.test',points:10,orders:null},clear,true);
 assert.doesNotMatch(view.content,/Rani|Paket|rani@example|Stale template/);
 assert.match(view.content,/Demo/);assert.match(view.content,/Riwayat belum tersedia/);
 assert.match(view.content,/demo@example.test/);
 const cloned=view.querySelector('.quick-actions-grid').querySelector('button');
 assert.equal(cloned.attrs.onclick,undefined);assert.notEqual(cloned,settings);
 cloned.onclick();const dialog=view.querySelector('dialog[open]');assert.ok(dialog);
 const logout=dialog.querySelectorAll('button').find(x=>x.textContent==='Keluar dari Akun');assert.ok(logout);logout.onclick();
 assert.equal(view.hidden,true);assert.equal(main.open,false);assert.equal(body.open,false);assert.equal(view.children.length,0);
});
