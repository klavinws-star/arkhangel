'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),sha=b=>createHash('sha256').update(b).digest('hex');
const c=JSON.parse(fs.readFileSync('chapters.json')),assets=c.map(x=>{const b=fs.readFileSync('assets/'+x.id+'.svg');assert.ok(/^<svg /.test(b.toString())&&!/<script|<foreignObject|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i.test(b.toString()));return {...x,sha256:sha(b),data:'data:image/svg+xml;base64,'+b.toString('base64')}});
fs.writeFileSync('data.js','globalThis.WINDOW_DATA='+JSON.stringify(assets)+';\n');
let h=fs.readFileSync('index.html','utf8');const sub=(a,b)=>{assert.equal(h.split(a).length,2);h=h.replace(a,()=>b)};
sub('<link rel="stylesheet" href="style.css">','<style>'+fs.readFileSync('style.css','utf8')+'</style>');
for(const n of ['data.js','model.js','app.js'])sub('<script src="'+n+'"></script>','<script>'+fs.readFileSync(n,'utf8')+'</script>');
fs.writeFileSync('window.html',h);fs.writeFileSync('evidence/assets.json',JSON.stringify(assets.map(({id,sha256})=>({id,sha256,rights:'Original vector illustration, authored for this study'})),null,2)+'\n');
