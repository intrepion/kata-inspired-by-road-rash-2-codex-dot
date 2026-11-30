import test from 'node:test';
import assert from 'node:assert/strict';

test('race entry, touch throttle, visibility pause, sound and locked roads use the real handlers',async()=>{
 const nodes=new Map(), keys=[], events=new Map(), docEvents=new Map(), drawn=new Set(), gainCalls=[], engineCalls=[];
 const grad={addColorStop(){}};
 const ctx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,fillText(t){drawn.add(t);},measureText(t){return {width:t.length*8};}},{get(o,k){return o[k]??(()=>{});}});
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
 globalThis.localStorage={getItem(){throw new Error('denied');}};
 globalThis.window={addEventListener:(k,v)=>events.set(k,v)};
 let resumed=0,started=0;
 globalThis.AudioContext=class {currentTime=7;destination={};resume(){resumed++;}createOscillator(){return {start(){started++;},connect(){},frequency:{setTargetAtTime(...a){engineCalls.push(a);}}};}createGain(){return {gain:{setTargetAtTime(...a){gainCalls.push(a);}},connect(){}};}};
 let frame;globalThis.requestAnimationFrame=(cb)=>{frame=cb;};
 await import('../../src/main.ts');
 assert.match($('overlay').html,/Storage unavailable/);assert.ok($('overlay').stages[1].disabled);
 $('overlay').stages[1].click();
 $('sound').click();assert.equal($('sound').attrs['aria-pressed'],'true');assert.equal(started,1);assert.equal(resumed,1);
 $('start').click();
 const throttle=keys.find(x=>x.dataset.key==='KeyW');throttle.onpointerdown({pointerId:9,preventDefault(){}});assert.equal(throttle.capture,9);
 let now=performance.now()+1;for(let i=0;i<95;i++)frame(now+=50);
 assert.match($('stage-label').textContent,/01 \/ EMBER BASIN/);
 assert.ok(Number($('speed').textContent)>0);assert.ok(engineCalls.at(-1)[0]>35);assert.equal(gainCalls.at(-1)[0],.018);
 throttle.onpointercancel();
 document.hidden=true;docEvents.get('visibilitychange')();frame(now+=50);
 assert.match($('overlay').html,/race is paused/);assert.equal(gainCalls.at(-1)[0],0);
 document.hidden=false;$('resume').click();frame(now+=50);
 assert.equal($('pause').textContent,'Pause (P)');
 events.get('blur')();frame(now+=50);assert.equal($('pause').textContent,'Resume (P)');
 $('sound').click();assert.equal($('sound').attrs['aria-pressed'],'false');
 const key=(code,repeat=false)=>{let prevented=false;events.get('keydown')({code,repeat,preventDefault(){prevented=true;}});return prevented;};
 assert.equal(key('KeyQ'),false);
 assert.ok(key('Enter',true));assert.equal($('pause').textContent,'Resume (P)');
 assert.ok(key('Enter'));frame(now+=50);assert.equal($('pause').textContent,'Pause (P)');
 assert.ok(key('Escape'));frame(now+=50);assert.equal($('pause').textContent,'Resume (P)');
});
