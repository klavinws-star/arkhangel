'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
function edit(n,a,b){const s=fs.readFileSync(n,'utf8');assert.equal(s.split(a).length,2,a);fs.writeFileSync(n,s.replace(a,()=>b))}
edit('app.js',`windows.map(w=>'<div class="free-window">'+time(w.start)+' — '+time(w.end)+' / '+(w.end-w.start)+' мин.</div>').join('')`,`windows.map(w=>'<button class="free-window" data-start="'+w.start+'" data-room="'+r+'" '+(selected().locked||w.end-w.start<selected().end-selected().start?'disabled':'')+' aria-label="Подставить '+time(w.start)+' в форму переноса">'+time(w.start)+' — '+time(w.end)+' / '+(w.end-w.start)+' мин.</button>').join('')`);
edit('app.js',"$('export').onclick=()=>",`$('free-results').onclick=e=>{const b=e.target.closest('button[data-start]');if(!b||b.disabled)return;$('room').value=b.dataset.room;$('start').value=b.dataset.start;$('start').dispatchEvent(new Event('change'));$('apply').focus();tell('Окно подставлено в форму. Расписание ещё не изменено.')};
$('export').onclick=()=>`);
fs.appendFileSync('style.css','\n.event .code{color:#f5f4e9}.event[aria-pressed=true] .code{color:#fff3d4}#free-results button:disabled{opacity:.62}#free-results button{font-variant-numeric:tabular-nums}.free-window{display:block}button:disabled{cursor:not-allowed}\n');
edit('browser-test.cjs',"await snap(mode+'-conflict');",`await snap(mode+'-conflict');
await check(mode+' free window stages draft without changing schedule',async()=>{await p.locator('#free-room').selectOption('A');await p.locator('#duration').selectOption('90');await p.locator('#find').click();const b=p.locator('#free-results button:not(:disabled)').first();assert.ok(await b.isVisible());await b.click();assert.equal(await p.locator('#room').inputValue(),'A');assert.equal(await p.locator('#start').inputValue(),'960');assert.deepEqual((await state()).events,seed.events);assert.equal(await p.locator('#apply').evaluate(x=>document.activeElement===x),true)});
`);
