import test from 'node:test';
import assert from 'node:assert/strict';
import {Race,idleInput} from '../../src/race.ts';
import {Renderer} from '../../src/render.ts';

function sampler(){
 const canvasCalls=[];
 let depth=0, angle=0;
 const state={measureText(t){return {width:t.length*8};},save(){depth++;},restore(){assert.ok(depth>0,'restore without save');depth--;},fillText(text){canvasCalls.push(['label',text]);},fill(){canvasCalls.push(['shape',this.fillStyle]);},translate(){angle=0;},rotate(a){angle=a;},fillRect(x,y,w,h){if(this.fillStyle==='#ec8657'&&x===-16&&y===-62&&w===32&&h===35)canvasCalls.push(['rider-angle',angle]);},createLinearGradient(){return {addColorStop(){}};}};
 const ctx=new Proxy(state,{get(o,k){return o[k]??(()=>{});}});
 const renderer=new Renderer({getContext:()=>ctx});
 return race=>{canvasCalls.length=0;renderer.draw(race);assert.equal(depth,0,'viewport stack restored');return [...canvasCalls];};
}
const step=(r,n,input=idleInput)=>{for(let i=0;i<n;i++)r.update(1/120,input);};
const start=()=>{const r=new Race(0);r.start();step(r,480);assert.equal(r.phase,'racing');return r;};

test('renderer distinguishes sliding and returning rider, then labels the real remount shield',()=>{
 const r=start(),draw=sampler();
 for(const v of r.rivals)v.distance=1000;
 r.speed=45;r.cars[0].distance=r.distance+3;r.cars[0].x=r.x;r.cars[0].speed=0;
 step(r,6);assert.equal(r.phase,'crashed');
 const slide=draw(r);
 assert.ok(slide.some(([k,a])=>k==='rider-angle'&&Math.abs(a)>.05),'sideways slide');
 assert.ok(!slide.some(([k,a])=>k==='label'&&a==='RECOVERY SHIELD'));
 step(r,180);assert.equal(r.phase,'returning');
 const returning=draw(r);
 assert.deepEqual(returning.filter(([k])=>k==='rider-angle'),[['rider-angle',0]],'returning rider is upright');
 for(let i=0;i<600&&r.phase==='returning';i++)step(r,1);
 assert.equal(r.phase,'racing');assert.ok(r.invulnerable>0);
 assert.ok(draw(r).some(([k,a])=>k==='label'&&a==='RECOVERY SHIELD'));
});

test('nitro plume appears during a real charge and disappears when it expires',()=>{
 const r=start(),draw=sampler();
 const plume=()=>draw(r).some(([k,a])=>k==='shape'&&a==='#89e7d2');
 assert.equal(plume(),false);
 step(r,180,{...idleInput,throttle:true});assert.ok(r.speed>15);
 step(r,10,{...idleInput,throttle:true,nitro:true});assert.equal(r.nitroCharges,2);
 assert.ok(plume());
 for(let i=0;i<600&&r.boost>0;i++)step(r,1);
 assert.equal(r.boost,0);assert.equal(plume(),false);
});
