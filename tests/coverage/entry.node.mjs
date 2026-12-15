import test from 'node:test';
import assert from 'node:assert/strict';

import {installBrowser} from './browser-fixture.mjs';
import {Race} from '../../src/race.ts';

test('real controls pause, finish, save and advance through the circuit',async(testContext)=>{
 const { $, keys, events, docEvents, gainCalls, engineCalls, frame, audioCounts } =
  installBrowser({getItem:()=>null});
 // Observe the active race for steering; all race updates still use the real handler.
 let current;
 const update=Race.prototype.update;
 Race.prototype.update=function(...args){current=this;return update.apply(this,args);};
 testContext.after(()=>{Race.prototype.update=update;});
 await import('../../src/main.ts');
 assert.match($('overlay').html,/Progress saves on this browser/);assert.ok($('overlay').stages[1].disabled);
 $('pause').click();
 events.get('blur')();
 document.hidden=true;docEvents.get('visibilitychange')();
 document.hidden=false;docEvents.get('visibilitychange')();
 assert.match($('overlay').html,/Start your engine/);
 $('overlay').stages[1].click();
 let now=performance.now()+1;
 frame(now+=50);
 assert.deepEqual(audioCounts(),{started:0,resumed:0},'no WebAudio before opt-in');
 $('sound').click();assert.equal($('sound').attrs['aria-pressed'],'true');
 assert.deepEqual(audioCounts(),{started:1,resumed:1});
 const startRace=$('start').onclick;
 $('start').click();
 startRace(); // A second activation must not restart countdown.
 const throttle=keys.find(x=>x.dataset.key==='KeyW');throttle.onpointerdown({pointerId:9,preventDefault(){}});assert.equal(throttle.capture,9);
 for(let i=0;i<95;i++)frame(now+=50);
 assert.match($('stage-label').textContent,/01 \/ EMBER BASIN/);
 assert.ok(Number($('speed').textContent)>0);assert.ok(engineCalls.at(-1)[0]>35);assert.equal(gainCalls.at(-1)[0],.018);
 throttle.onpointercancel();
 document.hidden=true;docEvents.get('visibilitychange')();frame(now+=50);
 assert.match($('overlay').html,/race is paused/);assert.equal(gainCalls.at(-1)[0],0);
 document.hidden=false;$('resume').click();frame(now+=50);
 assert.equal($('pause').textContent,'Pause (P)');
 events.get('blur')();frame(now+=50);assert.equal($('pause').textContent,'Resume (P)');
 events.get('blur')();
 document.hidden=true;docEvents.get('visibilitychange')();
 document.hidden=false;
 assert.match($('overlay').html,/race is paused/);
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
 const up=code=>events.get('keyup')({code});
 function ride(qualifying=true) {
  key('ArrowUp');key('KeyJ');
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
  assert.equal(current.finishPlace<=3,qualifying);
 }
 ride();
 assert.equal(writes,1);
 assert.equal(saved.medals[0],true);
 assert.equal(saved.unlocked,1);
 assert.match($('overlay').html,/QUALIFIED/);
 assert.match($('overlay').html,/Local progress saved/);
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

 // A late ride still records a finish, but use a full circuit time in the saddle,
 // not a modified result. The same road should be offered to retry.
 localStorage.setItem=()=>{throw new Error('Storage quota reached');};
 $('garage').click();$('overlay').stages[0].click();$('start').click();frame(now+=50);
 key('Enter'); // During countdown this neither restarts nor pauses the race.
 for(let i=0;i<1500&&current.rivals.some(r=>r.finishTime===null);i++) frame(now+=100);
 assert.ok(current.rivals.every(r=>r.finishTime!==null),'all seven rivals finished first');
 assert.equal(current.phase,'racing');
 ride(false);
 assert.match($('overlay').html,/Run it back/);
 assert.match($('overlay').html,/Storage unavailable/);
 assert.equal(current.stage,0);
 $('again').click();frame(now+=50);
 assert.equal(current.stage,0);
 assert.equal(current.phase,'countdown');

 // Deliberately steer off-road after reaching speed. The recovery HUD should
 // stay visible while brake is held, and a fifth crash should allow a retry.
 let sawRecovery=false,sawBoost=false,headingOffRoad=false;
 for(let i=0;i<10000&&current.phase!=='wrecked';i++){
   up('KeyS');up('ArrowDown');up('KeyA');up('KeyD');up('ShiftRight');up('KeyK');
   if(current.phase==='returning'){
     headingOffRoad=false;
     if(!sawRecovery){
       assert.match($('status').textContent,/Returning to bike/);
       const stopped=current.distance;
       key('KeyS');frame(now+=100);
       assert.equal(current.distance,stopped);
       sawRecovery=true;
     }
   }else if(current.phase==='racing'){
     key('KeyW');key('KeyK');if(!sawBoost&&current.speed>18)key('ShiftRight');
     if(current.speed>55&&current.invulnerable===0)headingOffRoad=true;
     if(headingOffRoad)key('KeyD');
     else if(Math.abs(current.x)>.05)key(current.x>0?'KeyA':'KeyD');
     if(current.boost>0){
       assert.match($('nitro').html,/BOOSTING/);
       sawBoost=true;
     }
   }
   frame(now+=100);
 }
 assert.ok(sawRecovery);
 assert.ok(sawBoost);
 assert.equal(current.phase,'wrecked',`phase ${current.phase}, speed ${current.speed}, x ${current.x}, crashes ${current.crashes}`);
 assert.equal(current.crashes,5);
 assert.match($('overlay').html,/Bike wrecked/);
 assert.match($('overlay').html,/Five hard falls/);
 assert.equal(writes,3,'neither failed storage nor wreck changes persisted results');
 assert.equal(current.nitroCharges,2);
});
