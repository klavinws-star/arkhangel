const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),vm=require('node:vm');
const p=path.resolve(__dirname,'../..'),read=x=>JSON.parse(fs.readFileSync(path.join(p,x),'utf8')),write=(x,v)=>fs.writeFileSync(path.join(p,x),JSON.stringify(v,null,2));
const sources=read('sources.json'),comp=read('competencies.json');
const updates={'Voyager':['Исходники изучены','Зафиксированы tree/blob IDs; curriculum, critic, сохранение успешных навыков, retrieval. Не считать LLM-оценку независимым доказательством.'],'Mindcraft':['Исходники изучены','ActionManager, stop/resume, timeout, self-prompt, история и проверка инвентаря.'],'Mindcraft CE':['Исходники изучены','Brain/Task, per-task tools, AbortController, generation, запрет поздних действий. Предложение для Айри, не внедрение.'],'packwiz':['Документация изучена','pack.toml / index.toml / .pw.toml, хеши, side; API dependencies не равны FML metadata.'],'NeoForge GameTest 1.21.1':['Документация изучена','GameTestHolder, NBT templates, namespace, runGameTestServer; игровое испытание ещё не проведено.']};
for(const x of sources){if(updates[x.title]){[x.status,x.detail]=updates[x.title];}if(x.title==='Промпт цикла 002'){x.url='cycles/002/START_PROMPT.md';}}
const add=[
{title:'JAR dependency audit',category:'Инструменты',url:'skill/scripts/jar-audit.cjs',status:'Проверено',detail:'10/10 проверок; 125 JAR, 402 зависимости, 3 явных расхождения Maven ranges. Не проверяет загрузчик целиком.'},
{title:'Архитектура агентов и Айри',category:'ИИ-агенты',url:'cycles/002/AGENT_ARCHITECTURE_RU.md',status:'Исходники изучены',detail:'Voyager, Mindcraft и CE: pins, сравнение, отмена, независимое подтверждение. Kingdoms 51c7a1c.'},
{title:'JAR audit — процедура',category:'Сборки',url:'cycles/002/DEPENDENCY_PROCEDURE_RU.md',status:'Проверено',detail:'Пошаговое использование, ограничения, packwiz, FML metadata и GameTest.'},
{title:'JAR audit — результаты',category:'Эксперименты',url:'cycles/002/jar-real.json',status:'Проверено',detail:'125 архивов, 123 прямых mod records, 32 вложенных, 402 dependencies, 88 review.'},
{title:'История 002',category:'Эксперименты',url:'cycles/002/RESEARCH.md',status:'Готово',detail:'Исходники агентов, Java аудитор, fixtures, уточнение правил wildcard и required, неизменность реальных JAR.'},
{title:'Промпт цикла 003',category:'Промпты',url:'CONTINUE.md',status:'Готово',detail:'Исследовать FML и JarJar; изолированный GameTest и fixture отмены задач.'}];
for(const x of add)if(!sources.some(y=>y.title===x.title))sources.push(x);
for(const x of comp){if(x.title==='Зависимости и релизы'){x.status='Статически проверено';x.detail='JAR audit: 10 тестов, 125 реальных JAR. packwiz docs; FML runtime ещё не проверен.';}if(x.title==='NPC и агенты'){x.status='Исходники изучены';x.detail='Voyager, Mindcraft, CE, Airi bridge 51c7a1c. Следом испытать owner generation.';}if(x.title==='Автотесты'){x.status='Документация изучена';x.detail='NeoForge GameTest 1.21.1, namespace, NBT, exit code. Следом реальный MDK.';}}
write('sources.json',sources);write('competencies.json',comp);
const file=path.join(p,'index.html');let h=fs.readFileSync(file,'utf8');
const data=[...sources,...comp.map(x=>({...x,category:'Компетенции',url:'',detail:x.priority+' · '+x.detail}))];
h=h.replace('CYCLE 001','CYCLE 002').replace('0.1.0','0.2.0').replace('Только статические результаты; интеграции и игровые тесты не проводились.','Два статических аудитора; игровые тесты и интеграция не проводились.').replace('<b>8/8</b>Проверки инструмента','<b>18/18</b>Проверки аудиторов').replace('<b>424</b>Структуры в инвентаре','<b>125</b>JAR проанализировано').replace('<b>43</b>Повторяющиеся ключи','<b>402</b>Зависимости').replace(' · <a href="cycles/001/worldgen-selftest.json">Тесты</a>',' · <a href="cycles/001/worldgen-selftest.json">Тесты 001</a> · <a href="cycles/002/jar-real.json">Аудит JAR</a> · <a href="cycles/002/jar-selftest.json">Тесты 002</a>');
const start=h.indexOf('const data='),end=h.indexOf(';const $=',start);assert.ok(start>=0&&end>start);
h=h.slice(0,start)+'const data='+JSON.stringify(data)+h.slice(end);
new vm.Script(h.match(/<script>([\s\S]*?)<\/script>/)[1]);fs.writeFileSync(file,h);
const before=read('cycles/002/jar-real-before-defaults.json'),after=read('cycles/002/jar-real.json');
assert.deepEqual(before.inventory.map(x=>[x.jar,x.sha256]),after.inventory.map(x=>[x.jar,x.sha256]));
const libs=['com/electronwill/night-config/core/3.8.3/core-3.8.3.jar','com/electronwill/night-config/toml/3.8.3/toml-3.8.3.jar','org/apache/maven/maven-artifact/3.8.5/maven-artifact-3.8.5.jar','org/apache/commons/commons-lang3/3.14.0/commons-lang3-3.14.0.jar','com/google/code/gson/gson/2.10.1/gson-2.10.1.jar'];
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const manifest=read('skill/manifest.json');const pins=manifest.assets.map(x=>({path:x,sha256:hash(path.join(p,'skill',x))}));
const out={siteScript:'PASS',catalog:sources.length,competencies:comp.length,inventoryHashesIdentical:true,jars:after.inventory.length,libraries:libs.map(x=>({path:x,sha256:hash('D:/MinecraftColony_1211/TLauncher/game/libraries/'+x)})),skillAssetPins:pins};
write('cycles/002/site-check.json',out);console.log(JSON.stringify({catalog:out.catalog,competencies:out.competencies,inventoryHashesIdentical:true,assets:pins.length}));
