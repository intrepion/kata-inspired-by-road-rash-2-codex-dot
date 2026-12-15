import test from 'node:test';
import assert from 'node:assert/strict';
import {installBrowser} from './browser-fixture.mjs';

test('denied storage access still shows the grid and starts a race', async()=>{
 const {$,frame}=installBrowser({getItem(){throw new Error('Storage read blocked');}});
 await import('../../src/main.ts');
 assert.match($('overlay').html,/Storage unavailable/);
 assert.ok($('overlay').stages[1].disabled);
 $('start').click();
 let now=performance.now()+1;
 for(let i=0;i<100;i++)frame(now+=50);
 assert.ok($('overlay').classes.has('hidden'));
 assert.match($('stage-label').textContent,/01 \/ EMBER BASIN/);
});
