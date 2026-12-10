'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),{test}=require('node:test');
const root=path.resolve(__dirname,'..'),old=process.env.ARK_BASELINE==='1';
const check=old?(()=>{const repo=path.resolve(root,'../..'),ref='a33c91c4f580123a619410d3b91b2bb9dd6de0fc';const r=spawnSync('git',['-C',repo,'show',ref+':research/app-builder/app-builder/scripts/context-packet.cjs'],{encoding:'utf8'});assert.equal(r.status,0);const line=r.stdout.split('\n').find(s=>s.startsWith('const validPath='));assert.ok(line);return new Function(line+';return validPath')()})():require('../app-builder/scripts/context-packet.cjs').validPath;
test('reserved device stem with extension is rejected',()=>{for(const p of ['CON.js','src/nul.md','src/aux.go','src/PRN.cjs','COM1.ts','src/LPT9.py','src/COM0.js','LPT0.cs','src/NUL.txt/main.go'])assert.equal(check(p),false,p)});
test('normal names and non-device prefixes remain valid',()=>{for(const p of ['src/console.js','src/auxiliary.go','com10.ts','src/lpt9-helper.py','src/CONTEXT.md','src/a.b.cjs'])assert.equal(check(p),true,p)});
test('existing path exclusions remain',()=>{for(const p of ['../file.js','src/.env.js','src/.git/a.js','src/a./b.js','C:/x.js','a\\b.js','src/id_rsa.go','x.bin'])assert.equal(check(p),false,p)});
