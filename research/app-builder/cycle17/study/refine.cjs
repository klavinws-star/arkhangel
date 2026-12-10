'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
let a=fs.readFileSync('app.js','utf8');
function replace(old,now){assert.equal(a.split(old).length,2,old);a=a.replace(old,()=>now)}
replace("$('detail').addEventListener('close',render)","$('detail').addEventListener('close',()=>{render();const t=document.querySelector('[data-detail=\"'+S.active+'\"]');if(t)t.focus();else if(returnFocus?.isConnected)returnFocus.focus()})");
replace("function update(a,draw=true){S=M.reduce(C,S,a);","function update(a,draw=true){const f=document.activeElement,focusId=f?.id,slot=f?.dataset?.slot;S=M.reduce(C,S,a);");
replace("if(draw)render();else count();","if(draw){render();if(focusId&&document.getElementById(focusId))document.getElementById(focusId).focus();else if(slot!==undefined)document.querySelector('[data-slot=\"'+slot+'\"]')?.focus()}else count();");
fs.writeFileSync('app.js',a);
let t=fs.readFileSync('test.cjs','utf8');const anchor="const receipt={passed,scope:";
assert.equal(t.split(anchor).length,2);
t=t.replace(anchor,()=>"check('same-state alternative layout preserves pair, filter, saved and notes',()=>{let s=run(run(run(init,{type:'filter',value:'Monet'}),{type:'save',id:a}),{type:'note',id:a,value:'test'});const x=run(s,{type:'layout',value:'contact'});assert.deepEqual({...x,layout:s.layout},s);assert.deepEqual(run(x,{type:'layout',value:'curated'}),s)});\ncheck('invalid alternative layout ignored',()=>assert.deepEqual(run(init,{type:'layout',value:'unknown'}),init));\ncheck('actual built Russian aliases',()=>{require('./catalog.js');assert.equal(M.search(globalThis.CATALOG,'Моне').length,5);assert.equal(M.search(globalThis.CATALOG,'Кувшинки').length,1)});\n"+anchor);fs.writeFileSync('test.cjs',t);
