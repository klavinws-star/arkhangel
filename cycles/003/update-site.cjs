const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),vm=require('node:vm');
const p=path.resolve(__dirname,'../..'),read=x=>JSON.parse(fs.readFileSync(path.join(p,x),'utf8')),write=(x,v)=>fs.writeFileSync(path.join(p,x),JSON.stringify(v,null,2));
const sources=read('sources.json'),comp=read('competencies.json');
for(const x of sources){if(x.title==='Промпт цикла 003')x.url='cycles/003/START_PROMPT.md';if(x.title==='JAR dependency audit')x.detail='10/10 проверок; 125 JAR, 402 зависимости. Для уточнения FML/JarJar применить второй этап 003.';}
const add=[
{title:'FML VersionSupportMatrix',category:'Сборки',url:'cycles/003/versions.json',status:'Проверено',detail:'Реальная библиотека FML 4.0.45, 6 проверок: Minecraft 1.21.1 допускает некоторые ranges для 1.21. Не целый запуск игры.'},
{title:'JarJar selection',category:'Инструменты',url:'skill/scripts/loader-probe.cjs',status:'Проверено',detail:'Штатный JarJarSelector 0.4.1: 59 выбранных путей, 4 проверки на совместимых и конфликтующих диапазонах.'},
{title:'Аудит FML — результаты',category:'Эксперименты',url:'cycles/003/loader-audit.json',status:'Проверено',detail:'334 satisfied, 3 matrix_override, 36 absent_nonrequired, 22 unselected_nested, 6 ambiguous_provider, 1 other_side_or_unknown.'},
{title:'FML/JarJar — процедура',category:'Сборки',url:'cycles/003/LOADER_PROCEDURE_RU.md',status:'Проверено',detail:'Второй этап аудита, точные версии, проверка SHA256; без полной эмуляции загрузки.'},
{title:'Task executor',category:'ИИ-агенты',url:'skill/scripts/task-executor.cjs',status:'Проверено',detail:'20 проверок лабораторного прототипа: generation, cancellation race, duplicate ID, partial, unknown. Не игровой NPC.'},
{title:'GameTest fixture',category:'Испытания',url:'cycles/003/gametest/README.md',status:'Подготовлено',detail:'NeoForge 21.1.266, две тестовые функции, переключаемая ошибка. NBT roundtrip OK, Gradle/игра не запускались.'},
{title:'История 003',category:'Эксперименты',url:'cycles/003/RESEARCH.md',status:'Готово',detail:'FML/JarJar, исполнитель, проект GameTest, 125 исходных JAR неизменны.'},
{title:'Промпт цикла 004',category:'Промпты',url:'CONTINUE.md',status:'Готово',detail:'FML dedup, GameTest при ресурсах, persistent journal, граф NBT/jigsaw.'}];
for(const x of add)if(!sources.some(y=>y.title===x.title))sources.push(x);
for(const x of comp){if(x.title==='Зависимости и релизы'){x.status='Библиотечно проверено';x.detail='125 JAR, 402 declarations; actual FML matrix and JarJar selection, full loader pending.';}if(x.title==='NPC и агенты'){x.status='Прототип проверен';x.detail='20 проверок executor fixture; реальный NPC не интегрирован.';}if(x.title==='Автотесты'){x.status='Подготовлено';x.detail='Минимальный GameTest candidate; не компилирован и не запущен.';}}
write('sources.json',sources);write('competencies.json',comp);
const file=path.join(p,'index.html');let h=fs.readFileSync(file,'utf8');
const data=[...sources,...comp.map(x=>({...x,category:'Компетенции',url:'',detail:x.priority+' · '+x.detail}))];
h=h.replace('CYCLE 002','CYCLE 003').replace('0.2.0','0.3.0').replace('Два статических аудитора; игровые тесты и интеграция не проводились.','Проверены штатные библиотеки FML/JarJar и исполнитель; игровые тесты и интеграция не проводились.').replace('<b>18/18</b>Проверки аудиторов','<b>48/48</b>Проверки инструментов').replace('<b>125</b>JAR проанализировано','<b>59</b>JarJar-пути выбраны').replace('<b>402</b>Зависимости','<b>402</b>Зависимости уточнены').replace(' · <a href="cycles/002/jar-selftest.json">Тесты 002</a>',' · <a href="cycles/002/jar-selftest.json">Тесты 002</a> · <a href="cycles/003/loader-audit.json">FML аудит</a> · <a href="cycles/003/executor-results.json">Executor</a> · <a href="cycles/003/gametest/README.md">GameTest</a>');
const start=h.indexOf('const data='),end=h.indexOf(';const $=',start);assert.ok(start>=0&&end>start);h=h.slice(0,start)+'const data='+JSON.stringify(data)+h.slice(end);new vm.Script(h.match(/<script>([\s\S]*?)<\/script>/)[1]);fs.writeFileSync(file,h);
const manifest=read('skill/manifest.json'),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const pins=manifest.assets.map(x=>({path:x,sha256:hash(path.join(p,'skill',x))}));
const out={siteScript:'PASS',catalog:sources.length,competencies:comp.length,skillAssetPins:pins};write('cycles/003/site-check.json',out);console.log(JSON.stringify({catalog:out.catalog,competencies:out.competencies,assets:pins.length}));
