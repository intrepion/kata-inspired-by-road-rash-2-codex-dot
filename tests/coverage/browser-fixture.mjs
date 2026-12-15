import assert from 'node:assert/strict';

export function installBrowser(storage) {
 const nodes=new Map(), keys=[], events=new Map(), docEvents=new Map(), gainCalls=[], engineCalls=[];
 const grad={addColorStop(){}};
 const ctx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,measureText(t){return {width:t.length*8};}},{get(o,k){return o[k]??(()=>{});}});
 class Item {
  constructor(tag='DIV'){this.tagName=tag.toUpperCase();this.dataset={};this.style={};this.attrs={};this.classes=new Set();this.classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)};}
  set innerHTML(s){this.html=s;for(const [,tag,id] of s.matchAll(/<(\w+)[^>]*\bid="([^"]+)"/g))nodes.set(id,new Item(tag));this.stages=Array.from(s.matchAll(/<button[^>]*data-stage="(\d+)"[^>]*>/g),([tag,i])=>{const b=new Item('button');b.dataset.stage=i;b.disabled=/\bdisabled\b/.test(tag);return b;});}
  querySelectorAll(){return this.stages??[];}
  getContext(){return ctx;}
  setAttribute(k,v){this.attrs[k]=v;}
  setPointerCapture(p){this.capture=p;}
  click(){if(!this.disabled)this.onclick?.();}
 }
 const app=new Item();const $=id=>{assert.ok(nodes.has(id),id);return nodes.get(id);};
 globalThis.document={querySelector:()=>app,getElementById:id=>nodes.get(id),querySelectorAll(){if(!keys.length)for(const [,k] of app.html.matchAll(/data-key="([^"]+)"/g)){const item=new Item('button');item.dataset.key=k;keys.push(item);}return keys;},addEventListener:(k,v)=>docEvents.set(k,v),hidden:false};
 globalThis.localStorage=storage;
 globalThis.window={addEventListener:(k,v)=>events.set(k,v)};
 let resumed=0,started=0;
 globalThis.AudioContext=class {currentTime=7;destination={};resume(){resumed++;}createOscillator(){return {start(){started++;},connect(){},frequency:{setTargetAtTime(...a){engineCalls.push(a);}}};}createGain(){return {gain:{setTargetAtTime(...a){gainCalls.push(a);}},connect(){}};}};
 let frame;globalThis.requestAnimationFrame=(cb)=>{frame=cb;};
 return {$, keys, events, docEvents, gainCalls, engineCalls, frame: now=>frame(now),
   audioCounts:()=>({resumed,started})};
}
