from pathlib import Path
import json,hashlib,zipfile,subprocess,re,shutil
r=Path(__file__).parent.parent.parent;c=Path(__file__).parent;s=r/'skill'
def read(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def write(p,v):Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2),encoding='utf8')
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
b=read(c/'mdg-build.json');qa=read(c/'mdg-qa-build.json');first=read(c/'mdg-build.json.first');f=read(c/'fabric-stage.json');m=read(c/'minemind-results.json');a=read(c/'autoquestgen-results.json');ext=read(c/'external-sources.json')
assert b['exit']==qa['exit']==0 and b['classes']==5 and qa['classes']==6 and 'BUILD SUCCESSFUL' in b['tail'] and 'BUILD SUCCESSFUL' in qa['tail']
assert first['stopReason']=='85s timeout' and len(f['libs'])==8 and len(f['profiles'])==2
for x in [read(c/'packtest-positive-preflight.json'),read(c/'packtest-negative-preflight.json'),read(c/'wisp-gametest-preflight.json')]:assert not x['executed'] and not x['acceptedEula']
assert len(m['tests'])==4 and m['tests'][1]['stats']['has_cycle'] and m['tests'][3]['stats']['quests']==6
assert len(a['steps'])==5 and sum(bool(x['recipeOutputEvidence']) for x in a['steps'])==4
assert len(ext)==3 and all(not x.get('error') for x in ext)
p=c/'wisp-mdg';artifacts=c/'artifacts';artifacts.mkdir(exist_ok=True)
for name,info in [('masterywisp-0.1.0.jar',b),('masterywisp-0.1.0-qa.jar',qa)]:
 src=p/'build/libs'/name;assert sha(src)==info['jarSHA256']
 dest=artifacts/name;shutil.copyfile(src,dest);assert sha(dest)==info['jarSHA256']
 with zipfile.ZipFile(dest) as z:assert z.testzip() is None
shutil.copyfile(p/'build/tmp/createMinecraftArtifacts/nfrt_artifact_manifest.properties',c/'mdg-artifact-manifest.properties')
report="""# Cycle 020 — actual ModDevGradle build and prepared runtime qualification
2026-12-10. Read state 0.19.0, continuation, skill references and prior Wisp/Harbor evidence. Initial free RAM 9937864 KiB, MDG attempts 9493036 and 9318820 KiB, QA build 6940860 KiB, final Wisp preflight 7304604 KiB. No production changes, no game or server process launched, no EULA accepted. Exact server Main bytecode confirms Eula.hasAgreedToEULA is called before GameTestServer path; do not bypass.
## Actual official build
MDG 2.0.147 + Gradle9.2.1 + NeoForge21.1.251 + Java21 + GeckoLib4.9.6. Isolated writable Gradle user home in lab, production dependency cache read-only via GRADLE_RO_DEP_CACHE, source and GeckoLib copied to lab. Official disableRecompilation mode. First actual build resolved145 artifacts but NFRT downloaded manifest and began duplicate Minecraft client/server/mapping downloads despite Gradle --offline; 85s limit stopped own process tree, partial downloads retained in lab cache, first logs saved. Corrective cache seed 38 files, 310121918 bytes, three official file SHA1 and size verified, remaining prior cache candidates SHA256 copy verification; no production writes. Second actual build reused Minecraft downloads and 5 cached stages; actual rename, binaryPatch, copyUnpatchedClasses, applyDevTransforms, binaryWithNeoForge completed. NFRT downloaded missing binarypatcher2.1.2 fatjar from official NeoForge Maven (not a fully network-free build). Build successful, elapsed79.5s, five classes, two warnings of deprecated EventBusSubscriber bus attribute; no test sources in product build. Product JAR SHA256 d9b58cb0aa3651b6d88bd274b7e52dbb0917a6ce4af199de27f1512a7f47a3b9. Exact manifest and logs retained. This is actual ModDevGradle build, not runtime proof.
QA variant conditional -PincludeGameTests includes separate source/resource dir, three GameTest methods and original 12x5x7=420-cell stone-floor template. Actual second Gradle build successful, elapsed19.4s, six classes. QA JAR SHA256 00d8631ed9e606410675bd54dbc1283b8b839de47b98f4ceb5d80ba7a45f6ef0. Original JAR unchanged. Runtime NOT RUN. Tests: registered entity spawn/max health/flying navigation type; ordinary paper/wrong seal rejection, correct owner, foreign player rejection, stop toggle and NBT load into newly constructed entity; path creation/acceptance/stop. Mock identities and path availability must be verified in actual GameTest. No real client, movement over ticks, world save/reopen, multiplayer or shader rendering. Product and QA archive hashes, entry separation and exact GeckoLib pin checked in preflight. 
## Fabric server stage
Actual official Minecraft1.21.1 server from cached artifact SHA1 and size checked against cached official version manifest. Exact Fabric0.19.3 and common libs pinned from cycle014, intermediary1.21.1 official Maven SHA1 checked, mappings.tiny present. Two distinct local server dirs, each contains server.jar, 8 exact previously qualified Harbor server-side mods including PackTest1.8.0, one positive/negative datapack respectively, loopback and online-mode configuration. 8 common launcher libraries shared between profiles. No EULA file accepted, no gameplay launch. Preflight verifies Java/artifact hashes, exact mods/data packs, EULA and memory. Guarded runners require explicit --run, >=6 GiB free memory, EULA true independently created by operator, 180s deadline, stop own process tree if low memory. Actual preflight blocked all three profiles for EULA. Direct FabricServerLauncher invocation based on exact bytecode and official loader docs; actual launcher/runtime behavior still untested. No runtime verdict inferred from exit alone. 
## Actual quest tools
MineMind pinned upstream build_quest_graph.py main executed on original Harbor chapter with explicit existing Universal Questbook SNBT adapter and overridden paths, no LLM. Four trials: seven quests/six roots/one edge clean; cycle flagged; absent dependency flagged; duplicate ID silently collapses count to six, no error. Own normalized graph strips misleading hardcoded Reclamation metadata. Require independent global ID uniqueness before graph acceptance. AutoQuestGen actual chain_for on Farmer's Delight: 5 curated stages, 4 exact output recipe matches (pot, skillet, cutting board, stove); rich soil absent from scanned recipe outputs, not proof unobtainable (other sources possible). Existing verified recipe source, no registry/runtime reachability. Product pack versions unchanged. 
## New professional tools
13 exact source files from three MIT repositories: headlesshq/headlessmc-skill 2210c9a4b7a6505168440d617a493c887ba6e76e (3), headlesshq/mc-runtime-test af8b81f4e032799ade629bb4f6082d9befd04162 (3), west3436/ftbquests-mcp 64eea096c8f9585896f74106b751c8afdf5b3d28 (7). Ready skill, actual CI workflow, backend interface, fake backend and error type inspected. HeadlessMC account requirements and rendering limitations explicit; use supported authenticated launch or CI only, not piracy. MC-Runtime-Test supports registered GameTests and minimum test count; valuable automated smoke tests, not visual player feedback. FTB MCP uses live quest APIs, defaults from actual serialization, registry lookup and real client screenshots when available. It mutates live server, must isolate and scope grants; no live bridge installed or started. Source review not execution. Source URLs https://github.com/headlesshq/headlessmc-skill https://github.com/headlesshq/mc-runtime-test https://github.com/west3436/ftbquests-mcp https://docs.neoforged.net/docs/1.21.1/misc/gametest/ https://github.com/neoforged/ModDevGradle https://wiki.fabricmc.net/documentation:fabric_loader
## Remaining gaps
No accepted EULA in the isolated lab dirs. No actual game tests, ProbeJS generated declarations, KubeJS runtime, FTB in-game completion, actual world/terrain, PBR rendering, client/account or performance. Do not spend further cycles repeating static checks for these same items. First user must review official EULA and personally accept in lab dirs; only then run staged tests sequentially. Desktop Commander quota nearly exhausted; no additional heavy work or production edits. 
"""
(c/'RESEARCH.md').write_text(report,encoding='utf8')
(s/'RUNTIME_QUALIFICATION_RU.md').write_text("""# Actual build and runtime gates
Use ModDevGradle official disableRecompilation mode where supported, exact target versions, independent writable Gradle user home, shared dependency cache read-only. Gradle --offline does not ensure NFRT stays offline; preseed verified official client/server/mappings and existing cache candidates. Preserve partial downloads/failure, limit subprocess memory and time, stop owned processes only. A successful build is not gameplay.
Maintain separate product and QA artifacts. Compile registered GameTest methods against exact target API and actual NBT template; no test code in product. Verify real test discovery, each test result, process exit, log and save state. No test claim without run. EULA checks must be respected; don't modify agreement on operator's behalf.
Use original Fabric server artifact verified against official version manifest and exact launcher libraries, distinct positive/negative dirs and loopback. Run one at a time; guard EULA, memory, artifact integrity and deadline. Never count an empty test list or EULA exit as success. See cycles/020/run-packtest.py and run-wisp-qa.py.
For quest graph tools, validate unique IDs across all objects before flattening and distinguish graph consistency from event/reachability. Curated progression chains must be checked against exact registry/recipes/trade/loot and version. Live FTB MCP edits require isolated server and explicit scope. Headless launch is not a visual render or substitute for account authorization.
""",encoding='utf8')
(c/'RUN_NEXT_RU.md').write_text("""# Три подготовленных испытания
Проверь https://www.minecraft.net/eula. Если принимаешь условия, самостоятельно создай файл eula.txt с единственной строкой eula=true в каждом из трёх изолированных каталогов:
D:\\MinecraftEngineeringLab\\cycles\\020\\wisp-mdg\\run-gametest
D:\\MinecraftEngineeringLab\\cycles\\020\\fabric-runtime\\positive
D:\\MinecraftEngineeringLab\\cycles\\020\\fabric-runtime\\negative
Никакие другие профили не затрагиваются. Не запускай тесты одновременно. Следующий цикл должен начать с проверки файлов, памяти и точных хешей, затем последовательно run-wisp-qa.py --run, run-packtest.py positive --run, run-packtest.py negative --run через установленный Python. Проверить реальные имена, число и результат тестов, не только код выхода. При падении исправить точную причину, при отсутствии согласия не запускать. Три GameTest Wisp ещё не выполнялись, обычный клиент и PBR требуют отдельного теста. 
""",encoding='utf8')
(r/'CURRENT_STATE.md').write_text("# ARKHANGEL Minecraft Modpack Mastery Lab — 0.20.0 experimental\nCycle020: actual official MDG build Mastery Wisp0.1.0 successful, five classes, separate QA JAR six classes with 3 native GameTest methods compiled. Fabric Harbor PackTest positive and negative staged with exact server/libs/mods; all 3 preflights blocked on missing EULA; no game run. MineMind actual graph 4 trials, duplicate ID collapse; AutoQuestGen 4/5 recipe output matches. New HeadlessMC Skill/CI and FTB MCP source review. No production changes, no game/ProbeJS/PBR. See cycles/020/RESEARCH.md, RUN_NEXT_RU.md, skill/RUNTIME_QUALIFICATION_RU.md.\n",encoding='utf8')
(r/'CONTINUE.md').write_text("""# Cycle 021 — run prepared tests, no more repeated static exercises
Read Skill0.20.0, CURRENT_STATE.md, RUNTIME_QUALIFICATION_RU.md, cycles/020/RESEARCH.md and RUN_NEXT_RU.md. Main goal universal modpack mastery, Kingdoms optional transfer only.
1. Verify independently accepted EULA files in three exact lab directories and >=6 GiB free RAM. If accepted, run Wisp official GameTest via run-wisp-qa.py --run, then separate positive and negative PackTest via run-packtest.py. Verify real test discovery and actual outcomes; fix defects from real logs only. If blocked by EULA, stop game work and ask operator to accept, do not repeat more static tests.
2. With authorized isolated client/server, complete Wisp behavior across ticks, actual owner permissions, NBT save/reopen, animation/render and PBR. Record genuine observations, not build status. Verify exact ProbeJS/KubeJS runtime and declaration dump in separate profile; use actual registry and FTB quest MCP with isolated scoped access.
3. Learn from real professional tools: HeadlessMC/MC-Runtime-Test, FTB Quests MCP, MineMind, AutoQuestGen. Choose based on verified practical gaps, avoid heavyweight or uncontrolled actions.
4. Improve Harbor/Workshop/Emberwatch only based on meaningful evidence: user comprehension, interesting choices, world/quest/visual coherence, actual performance. No unnecessary versions. Preserve accumulated results; update skill/site/archive only for verified progress. Do not change working Kingdoms or ARKHANGEL, respect PC and Desktop Commander quota.
""",encoding='utf8')
catalog=read(r/'mastery/catalog.json');sources=read(r/'sources.json');comp=read(r/'competencies.json')
updates=[
('Инструменты','Mastery Wisp official MDG build','Практически проверено','cycles/020/artifacts/masterywisp-0.1.0.jar','Actual Gradle 9.2.1 and ModDevGradle 2.0.147, five classes; no runtime.'),
('Инструменты','Wisp native GameTest QA candidate','Экспорт проверен','cycles/020/artifacts/masterywisp-0.1.0-qa.jar','Three native tests compiled, separate QA JAR, not executed.'),
('Инструменты','Fabric PackTest isolated server stage','Частично проверено','cycles/020/fabric-stage.json','Actual server/libs/mods staged, positive and negative preflights blocked by EULA.'),
('ИИ','MineMind graph execution','Практически проверено','cycles/020/minemind-results.json','Actual graph builder on Harbor; cycle and absent dependency found, duplicate ID silently collapses.'),
('Инструменты','AutoQuestGen curated recipe comparison','Практически проверено','cycles/020/autoquestgen-results.json','Actual chain_for and 4/5 recipe output matches; no runtime reachability.'),
('ИИ','HeadlessMC Skill and MC-Runtime-Test','Исходники изучены','cycles/020/external-sources.json','Pinned MIT skill and real CI workflow, account rules and native test gates.'),
('ИИ','FTB Quests MCP live bridge','Исходники изучены','cycles/020/external-sources.json','Pinned backend contracts, live registry/schema and screenshot workflow; no bridge startup.'),
('Доказательства','Cycle 020','Готово','cycles/020/RESEARCH.md','Actual MDG builds, exact runtime stage and professional graph comparisons.'),
('Доказательства','Cycle 021','Готово','CONTINUE.md','Run prepared actual tests after EULA; stop repeating static work.')]
for category,title,status,url,detail in updates:
 x=dict(category=category,title=title,status=status,url=url,detail=detail)
 for arr in (catalog,sources):
  ids=[i for i,y in enumerate(arr) if y['title']==title]
  if ids:arr[ids[0]]=x
  else:arr.append(x)
for x in comp:
 if x['title']=='Творческое производство':x['detail']='Wisp own model and animation integrated into actual MDG-built mod, no game render.'
 if x['title']=='Специализированные ИИ и MCP':x['detail']='Actual MineMind graph and AutoQuestGen chain comparisons; HeadlessMC and FTB bridge source review.'
 if x['title']=='Архитектура игровых продуктов':x['detail']='Official MDG product and QA JAR built, isolated PackTest profiles staged; runtime EULA gate.'
write(r/'mastery/catalog.json',catalog);write(r/'sources.json',sources);write(r/'competencies.json',comp)
sk=s/'SKILL.md';v=sk.read_text(encoding='utf8').replace('# Minecraft Engineering — 0.19.0','# Minecraft Engineering — 0.20.0');assert '## Cycle 020' not in v
sk.write_text(v+'\n## Cycle 020 — actual professional build and runtime staging (0.20.0)\nRead RUNTIME_QUALIFICATION_RU.md. Actual MDG build product and separate QA with 3 native tests, prepared isolated Fabric PackTest profiles, preflight EULA blocked. Actual MineMind graph and AutoQuestGen chain comparisons, professional source study. No game, ProbeJS or rendering claims.\n',encoding='utf8')
m=read(s/'manifest.json');assert m['version']=='0.19.0';m['version']='0.20.0';m['assets']+=['RUNTIME_QUALIFICATION_RU.md'];m['capabilities']+=['official_moddevgradle_build','separate_native_gametest_qa_candidate','isolated_fabric_packtest_stage','minemind_actual_graph_comparison','autoquestgen_actual_chain_comparison'];m['evidence']+=['../cycles/020/'+n for n in ['mdg-build.json','mdg-build.json.first','mdg-qa-build.json','mdg-cache-seed.json','fabric-stage.json','wisp-gametest-preflight.json','packtest-positive-preflight.json','packtest-negative-preflight.json','minemind-results.json','autoquestgen-results.json','external-sources.json']];m['limitations']=[x for x in m['limitations'] if 'Wisp compiled but no Gradle/full runtime' not in x]+['actual MDG build succeeded; GameTest and PackTest not run because EULA missing','first MDG offline attempt triggered duplicate download; fixed via local cache','MineMind duplicate IDs silently collapse; static recipe outputs not reachability'];write(s/'manifest.json',m)
def site(name,data):
 f=r/name;h=f.read_text(encoding='utf8');(c/(name+'.before')).write_text(h,encoding='utf8')
 h=h.replace('0.19.0','0.20.0',1).replace('CYCLE 019','CYCLE 020')
 if name=='mastery.html':h=h.replace('<h2>Библиотека','<p><a href="cycles/020/artifacts/masterywisp-0.1.0.jar">Mastery Wisp — официальный MDG JAR</a> · <a href="cycles/020/artifacts/masterywisp-0.1.0-qa.jar">QA JAR</a> · GameTest и PackTest не запущены. <a href="cycles/020/RUN_NEXT_RU.md">Условия запуска</a>.</p><h2>Библиотека',1)
 start=h.index('const data=');end=h.index(';const $=',start)
 h=h[:start]+'const data='+json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+h[end:]
 script=re.search(r'<script>([\s\S]*?)</script>',h)[1];temp=c/(name+'.js');temp.write_text(script,encoding='utf8')
 result=subprocess.run(['node','--max-old-space-size=96','--check',str(temp)],capture_output=True,timeout=10)
 assert result.returncode==0,result.stderr.decode('utf8','replace')
 assert json.loads(h[h.index('const data=')+11:h.index(';const $=')])==data
 f.write_text(h,encoding='utf8')
site('mastery.html',catalog);site('index.html',sources+[dict(x,category='Компетенции',url='',detail=x.get('priority','')+' · '+x.get('detail','')) for x in comp])
pins=[dict(path=x,sha256=sha(s/x)) for x in m['assets']]
check={'version':m['version'],'sourceEntries':len(sources),'masteryEntries':len(catalog),'competencies':len(comp),'skillAssetPins':pins,'siteSyntax':'PASS','embeddedData':'PASS','browser':'NOT_RUN_RESOURCE_BUDGET'}
write(c/'site-check.json',check)
prev=r/'archives/MinecraftEngineeringLab_019.zip';out=r/'archives/MinecraftEngineeringLab_020.zip';assert not out.exists()
changed={f.relative_to(r).as_posix():f for f in [r/'CURRENT_STATE.md',r/'CONTINUE.md',r/'sources.json',r/'competencies.json',r/'mastery/catalog.json',r/'index.html',r/'mastery.html',s/'SKILL.md',s/'manifest.json',s/'RUNTIME_QUALIFICATION_RU.md']}
# Avoid recursively walking copied game artifacts or Gradle trees. Include only owned files and evidence.
for f in c.iterdir():
 if f.is_file() and not f.name.endswith('.before') and not f.name.endswith('.html.js'):changed[f.relative_to(r).as_posix()]=f
for top in [c/'artifacts',c/'quest-fixtures',p/'src',p/'qa-src']:
 for f in top.rglob('*'):
  if f.is_file():changed[f.relative_to(r).as_posix()]=f
for f in [p/'settings.gradle',p/'build.gradle',p/'gradle.properties']:changed[f.relative_to(r).as_posix()]=f
with zipfile.ZipFile(prev) as old,zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 assert old.testzip() is None
 for n in old.namelist():
  if n not in changed:z.writestr(n,old.read(n))
 for n,f in changed.items():z.write(f,n)
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None and all(n in z.namelist() for n in changed)
 result={'version':m['version'],'sources':len(sources),'mastery':len(catalog),'competencies':len(comp),'assets':len(pins),'entries':len(z.namelist()),'bytes':out.stat().st_size,'sha256':sha(out),'browser':check['browser'],'productSHA256':b['jarSHA256'],'qaSHA256':qa['jarSHA256']}
print(json.dumps(result,ensure_ascii=True),flush=True)
