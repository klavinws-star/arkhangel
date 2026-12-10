'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const stage=process.argv[2];assert.ok(path.isAbsolute(stage)&&path.basename(stage)==='atlas-agenda-study'&&!fs.existsSync(stage));fs.mkdirSync(stage);
const orig=path.join(stage,'../atlas-showcase');
for(const n of ['store.cjs','server.cjs','seed.json','test.cjs'])fs.copyFileSync(path.join(orig,n),path.join(stage,n),fs.constants.COPYFILE_EXCL);
let app=fs.readFileSync(path.join(orig,'app.mjs'),'utf8');
function replace(a,b){assert.equal(app.split(a).length,2,a);app=app.replace(a,b)}
const start=app.indexOf('function overview(){'),end=app.indexOf('\nconst table=createTable',start);assert.ok(start>0&&end>start);
const overview=fs.readFileSync(path.join(__dirname,'agenda-overview.txt'),'utf8');
app=app.slice(0,start)+overview+'\n'+app.slice(end);
replace("let state,session,journalKey,viewName='overview',mode='board'","let state,session,journalKey,viewName='overview',mode='board'");
replace("$('mobile-menu').setAttribute('aria-expanded','false');document.querySelector('.sidebar').classList.remove('open');","$('mobile-menu').setAttribute('aria-expanded','false');");
replace("$('mobile-menu').onclick=()=>{$('mobile-menu').setAttribute('aria-expanded',String(document.querySelector('.sidebar').classList.toggle('open')))};","$('mobile-menu').onclick=()=>{const n=$('navigation');const expanded=$('mobile-menu').getAttribute('aria-expanded')==='true';$('mobile-menu').setAttribute('aria-expanded',String(!expanded));n.classList.toggle('nav-expanded',!expanded)};");
fs.writeFileSync(path.join(stage,'app.mjs'),app);
fs.writeFileSync(path.join(stage,'index.html'),fs.readFileSync(path.join(__dirname,'agenda.html')));
const css=fs.readFileSync(path.join(orig,'style.css'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'agenda.css'),'utf8');fs.writeFileSync(path.join(stage,'style.css'),css);
let test=fs.readFileSync(path.join(stage,'test.cjs'),'utf8');test=test.replaceAll('Проект в движении','План выпуска').replace("await p.locator('.metric-number').first().innerText()","await p.locator('#agenda-total').innerText()").replace("assert.equal(await p.locator('#agenda-total').innerText(),'9')","assert.equal(await p.locator('#agenda-total').innerText(),'9')");fs.writeFileSync(path.join(stage,'test.cjs'),test);
console.log('Agenda study isolated; original app untouched');
