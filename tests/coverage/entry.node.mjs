import test from 'node:test';
import assert from 'node:assert/strict';

import {Race} from '../../src/race.ts';

test('real controls pause, finish, save and advance through the circuit',async(testContext)=>{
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
 // Observe the active race for steering; all race updates still use the real handler.
 let current;
 const update=Race.prototype.update;
 Race.prototype.update=function(...args){current=this;return update.apply(this,args);};
 testContext.after(()=>{Race.prototype.update=update;});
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

 // Held inputs drive the real simulation to a result and through road selection.
 let writes=0,saved;
 localStorage.setItem=(_,value)=>{writes++;saved=JSON.parse(value);};
 assert.ok(key('KeyP'));
 function ride() {
  key('ArrowUp');key('KeyJ');
  const up=code=>events.get('keyup')({code});
  for(let i=0;i<5000&&!['finished','wrecked'].includes(current.phase);i++){
   const danger=current.cars.find(c=>c.distance-current.distance>0&&c.distance-current.distance<75);
   const target=danger?(danger.x>0?-.2:.2):0;
   up('ArrowRight');up('ArrowLeft');
   if(target-current.x>.025)key('ArrowRight');
   if(target-current.x<-.025)key('ArrowLeft');
   frame(now+=1000/30);
  }
  up('ArrowUp');up('KeyJ');up('ArrowRight');up('ArrowLeft');
  assert.equal(current.phase,'finished');
  assert.ok(current.finishPlace<=3);
 }
 ride();
 assert.equal(writes,1);
 assert.equal(saved.medals[0],true);
 assert.equal(saved.unlocked,1);
 assert.match($('overlay').html,/QUALIFIED/);
 frame(now+=50);assert.equal(writes,1,'finishing saves only once');
 $('garage').click();
 assert.equal($('overlay').stages[1].disabled,false);
 assert.equal($('overlay').stages[2].disabled,true);
 assert.match($('overlay').html,/BEST/);
 $('overlay').stages[1].click();
 key('Enter');
 frame(now+=50);
 assert.equal(current.stage,1);
 ride();
 assert.equal(saved.unlocked,2);
 key('Enter');frame(now+=50);
 assert.equal(current.stage,2);
 ride();
 assert.equal(saved.medals[2],true);
 assert.match($('overlay').html,/Circuit complete/);
 assert.match($('overlay').html,/Race again/);
});
