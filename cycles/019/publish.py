from pathlib import Path
import json,hashlib,zipfile,subprocess,re
r=Path(__file__).parent.parent.parent;c=Path(__file__).parent;s=r/'skill'
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2),encoding='utf8')
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
w=read(c/'wisp-visual.json');native=read(c/'native-overrides.json');q=read(c/'harbor-quest-results.json');a=read(c/'api-evidence.json');j=read(c/'jar-inspector-results.json');ext=read(c/'external-sources.json');packs=read(c/'pack-study.json')
assert sha(c/'wisp-seal-visual.zip')==w['resourcePackSHA256']
assert native['exit']==0 and len(native['passes'])==6
assert q['questCount']==7 and q['rootCount']==6 and q['explicitOptional']==4 and not q['refinedCleanFindings']
assert sha(c/'harbor-chapter/harbor_life.snbt')==q['chapterSHA256']
assert a['kubejs']['exit']==0 and a['itemOverrides']['exit']==0 and j['checks']==6 and j['exit']==2
assert sum(x['quests'] for x in packs)==75
assert sum(len(x['files']) for x in ext)==19
old=read(s/'manifest.json');assert old['version']=='0.18.0'
report="""# Cycle 019 — native visual predicate, useful quest design and external diagnostic comparison
2026-12-10. Read current state, continuation, MOD_PRODUCTION_RU, previous Wisp candidate and evidence. Initial free memory 1364700 KiB, later 2597848, 4013140, 4256172, 6064108, 5654336 and 4966720. Never exceeded the previously defined 6 GiB game gate in observed readings. No approved separate server EULA established. No Minecraft startup, GameTest/PackTest, shader renderer, full mod build, or production writes. Bounded small sequential javap/Java/Python probes; no heavy decompile or external paid LLM.
## Wisp isolated visual companion pack
Verified existing recipe-bearing Wisp JAR hash and archive CRC, five classes and exact recipe bytes. It remains unchanged. Prior Emberwatch paper model had custom_model_data >=13013 threshold; native Wisp Java interaction checks exact 13013. Created separate resource pack wisp-seal-visual.zip (format34 for Minecraft1.21.1), original field seal geometry and animated texture reused with own namespace, original vanilla paper model fallback. Two thresholds 13013 and 13014. Inspected exact mapped ItemOverrides bytecode: reverse construction of override list and BakedOverride comparison. Actual private BakedOverride predicate invoked by reflection in pinned Java21 / mapped pre-patch Minecraft1.21.1 with 192MiB heap, one processor, six boundary values 0,13012,13013,13014,13015,20000 pass. The original model gets selected only for 13013 under tested order/threshold semantics. Not full ItemOverrides.resolve, model baking, texture rendering, PBR, resource reload, or in-world test. Global paper model override conflicts possible; isolated pack only. Actual entity registration, ownership, pathfinding, persistence, multiplayer and renderer remain untested. No changes to prior candidate or production pack.
## KubeJS exact bytecode evidence
Actual javap -s -p on installed read-only KubeJS JAR, exact hash in api-evidence.json. ServerEvents RECIPES/TAGS etc, ItemStackKJS.kjs$withCount(int) -> ItemStack, RecipesKubeEvent custom(Context,JsonObject)->KubeRecipe, remove and replaceInput/replaceOutput exact signatures; raw declarations in kubejs-api.txt. These are Java-level contracts, not JS call signatures or generated ProbeJS declarations. No ProbeJS dump, Rhino overload/alias or event execution, no complete common comparison. Prior MappingIO/ModLens/javap evidence retained. Do not generate fake .d.ts.
## Harbor: life on the shore
Original seven activity-based quests: home/night, fishing, pond, planting, breeding, trade, safe honey harvest. Six independent roots, one thematic dependency (fish -> pond); four explicit optional flags (pond, animals, trade, honey), no manual checkmark tasks. Original Russian explanations, no copied external quest text. Actual original 1.21.1 JAR contains seven advancement JSON definitions; triggers, requirements and hashes preserved. Actual upstream Universal Questbook SNBT parser/writer, qid stable IDs and selected dependency/task/layout/text validators executed. No findings after optional refinement; intentionally wrong dependency and overlapping node detected. Separate source check rejects absent advancement ID. Existing FTB chapter samples support advancement field syntax, but no runtime task completion, retroactive unlock behavior, or full book/global ID validation. Own new chapter slot, stable 15 IDs, not installed. Offline preview.html is conceptual UI, not rendered FTB interface. No version bump to Harbor.
## New professional external research and practical comparison
Four exact repositories, 19 sampled files individually hashed. Maddest-Lad/Minecraft-Tools bc8839f5f83ca0157b61d6b3b41a7d52f0b40ca2, license unknown: inspected actual 9669-byte inspect_jars.py in full, standard-library read-only ZIP metadata, no extraction/network/exec, 2MiB metadata cap. Actual isolated execution -I on own Wisp JAR and three tiny synthetic JARs: correct identity/loader/version and SHA512, side, nested declaration, duplicate mod IDs, malformed metadata; six checks, expected exit2 for malformed fixture. Not a loader resolver or nested discovery. Other log skill source and function index reviewed, not executed. No redistribution of unknown-license upstream source. 
MineMind 8b9a1a309158f561222d1b746df09c500d6d957f MIT: actual build_quest_graph.py flattens SNBT tasks/rewards/dependencies and lang, planner sorts frontier and requests LLM action JSON. Useful separation of content graph, state and plan. extract_json counts braces without tracking quoted strings; potential failure on braces in string, not tested. No agent/LLM runtime or claim of improved AI gameplay. 
AutoQuestGen e03fc55639ab8bdeaf7ba9ec936fd2b5a5f8bce6: public metadata NOASSERTION, local LICENSE sampled. Actual mod_progression.py hand-curated opening/ending steps, alternative IDs, campaign/navigation test source files retained. Curated game actions complement advancement graphs but exact runtime reachability requires independent proof. No app or full generator execution; upstream claimed gameplay checks are not our evidence. 
Arcane Frontiers d1d30017383889a46503c5f9aa75a77a1c938cd8, unknown license, original three SNBT chapters parsed with existing upstream parser: frontier18 (10 checkmark,7 item,1 advancement); arcane29 (19 item,10 checkmark); world28 (8 item,20 checkmark). Total75 quests/tasks,40 checkmark,34 item,1 advancement. This is a sample, not the entire pack. Useful onboarding and separate themes; Harbor intentionally emphasizes automatic advancement detection and optional activities. No player preference or superiority inferred.
Public sources: https://github.com/Maddest-Lad/Minecraft-Tools ; https://github.com/Boyan253/minemind ; https://github.com/Antidqrk/AutoQuestGen ; https://github.com/cyork95/arcane-frontiers ; https://kubejs.com/wiki/tutorials/getting-started . Other candidate NekoJS portable event contract is not verified for exact version or practically executed. No external code vendored.
## Product decision
Harbor0.3.0, Workshop0.3.0, Emberwatch0.2.0 and Mastery Wisp0.1.0 remain unchanged. New visual pack and Harbor chapter are independent candidates. No new artistic render, terrain placement, game performance, PackTest or full world editor work. Actual game qualification is highest priority, not another static skill exercise. Desktop Commander reported 95 percent usage before publication. Site syntax and embedded data checked without browser, archive CRC and hash checked. 
"""
(c/'RESEARCH.md').write_text(report,encoding='utf8')
(s/'PLAYABLE_QUALIFICATION_RU.md').write_text("""# Playable qualification: visual boundaries, purposeful quests, external diagnostics
Separate game logic, rendering and actual player interaction. For Minecraft1.21.1 paper CustomModelData overrides use thresholds, not equality; exact integer selection requires a higher threshold fallback in correct order. Native BakedOverride boundary checks are not render verification. Global paper overrides may collide with other resource packs; use dedicated registered items where appropriate and test real rendering.
Questbook: use actual advancement source/registry evidence and selected SNBT validators; stable identifiers and negative fixtures; no artificial prerequisites, label optional content explicitly. Static existence is not automatic FTB completion, retroactive progress or global identity proof. Curated activity guidance complements graphs; do not infer availability from name alone.
External tools: verify commit, license and artifact hash, inspect scope and source; run bounded read-only tools on disposable fixtures. Metadata inspector is not loader; log attribution is not causality. Keep AI planning separate from authoritative effects. Never call cloud LLM or launch game without authorized environment.
Actual KubeJS Java signatures do not guarantee Rhino/ProbeJS surface. Generate actual version-specific declarations from isolated game; compare owner/descriptors, aliases and recipe events on a small known example. No fabricated typings.
""",encoding='utf8')
(c/'RUN_GAME_RU.md').write_text("""# Gate for the next real runtime test
Do not launch when available physical memory is below 6 GiB, or without an isolated approved environment. Do not close other applications, overwrite worlds, or accept EULA on operator's behalf. If dedicated server is required, operator must review https://www.minecraft.net/eula and independently accept for that isolated server. Installation of exact runtime via official loader tools is a separate step, not proven by a compile candidate. Keep two distinct profiles: NeoForge 21.1.251 + GeckoLib4.9.6 + Mastery Wisp0.1.0 for the mod test; prior pinned Fabric1.21.1 + PackTest1.8.0 for the PackTest packs. Never mix loaders. Reuse verified artifacts; validate side, versions, dependencies, exact hashes. No production pack/world.
Wisp positive: startup, registration, summon in disposable world, craft paper/copper/amethyst seal, visual model only for intended integer, first owner binding, following toggle, no natural spawn, real movement and collision, owner too near/far/absent, save and reopen. Negative: ordinary paper, wrong model data, other player, wrong loader, PBR unsupported. Record actual client and server results, world/log/evidence hashes, not only commands. Note server owner not synced to client in existing code; verify prediction/feedback and fix if required. Test new visual pack alone, then any explicitly approved combination.
PackTest: use previously qualified positive and negative packs separately, inspect discovery and expected failure; record exact test names, exit status, world and logs. Profile only in approved real game, with fixed route and settings; no synthetic FPS/TPS.
""",encoding='utf8')
(r/'CURRENT_STATE.md').write_text("# ARKHANGEL Minecraft Modpack Mastery Lab — 0.19.0 experimental\nCycle019: separate Wisp visual pack, actual native BakedOverride predicates 6/6 boundary tests; existing mod candidate unchanged, no render/runtime. Exact KubeJS bytecode inspected, ProbeJS dump pending. Harbor original 7 advancement tasks, 6 roots, 4 explicit optional; actual vanilla source evidence and upstream SNBT/selected validation. New Minecraft-Tools inspector actually tested 6 checks on Wisp and 3 synthetic JARs. MineMind/AutoQuestGen actual source samples and 75 Arcane Frontiers quests parsed. No game/PackTest, entity registration, shader rendering or world placement. Low memory/isolated authorization gate and Desktop quota. See cycles/019/RESEARCH.md, RUN_GAME_RU.md and skill/PLAYABLE_QUALIFICATION_RU.md.\n",encoding='utf8')
(r/'CONTINUE.md').write_text("""# Cycle 020 — actual playable qualification, no more shallow loops
Read Skill0.19.0, CURRENT_STATE.md, PLAYABLE_QUALIFICATION_RU.md, MOD_PRODUCTION_RU.md and cycle019 results/RUN_GAME_RU.md. Main goal universal modpack mastery, Kingdoms only optional transfer.
1. First check RAM and existence of approved isolated game environment. If gates pass, do real Wisp startup, entity registration, owner interaction, navigation, visual pack, animation, persistence and save/reopen, then separate PackTest positive and negative in correct Fabric environment. If blocked, record exact obstacle and prioritize preparation without pretending success; do not keep repeating prior probes.
2. Generate real ProbeJS declarations in exact isolated KubeJS/NeoForge profile when safe. Compare identical small API tasks with Java, MappingIO, ModLens and actual KubeJS, include wrong signature/unsupported input. Preserve runtime evidence.
3. Validate Harbor 7-quest chapter in an actual independent FTB environment, including completed-before-install cases, optional tasks, localization, global IDs and quest UI. Study AutoQuestGen curated guides and MineMind quest DAG with bounded licensed source experiments, not paid LLM or uncontrolled agent. Compare against interesting coherent genre design.
4. Develop world/art only for meaningful playable purpose: Wisp gameplay, PBR actual target render, differentiated settlement terrain placement and safe traversal. Use professional tools; no arbitrary version bumps or repeated static-only reports.
5. Search for new high-quality tools/skills where they address gaps. Preserve evidence and mistakes; update Skill, site, archive only with substantive verified changes. Respect remaining Desktop Commander quota and PC memory; no production Kingdoms/ARKHANGEL edits.
""",encoding='utf8')
(c/'START_PROMPT.md').write_text('Cycle 019: native model predicate boundary, purposeful Harbor chapter, exact KubeJS API evidence and external diagnostic/source comparison. No game claims.\n',encoding='utf8')
catalog=read(r/'mastery/catalog.json');sources=read(r/'sources.json');comp=read(r/'competencies.json')
updates=[
('Творчество','Wisp seal native visual boundary','Библиотечно проверено','cycles/019/native-overrides.json','Actual BakedOverride comparison, 6 boundary cases; isolated paper override pack, no render.'),
('Инструменты','Exact KubeJS Java contract','Практически проверено','cycles/019/api-evidence.json','Actual javap signatures; Rhino/ProbeJS and recipe events not executed.'),
('Геймдизайн','Harbor life at the shore chapter','Библиотечно проверено','cycles/019/harbor-chapter/preview.html','7 actual vanilla advancement references, 6 roots, 4 optional, upstream SNBT and selected validation; no game.'),
('Инструменты','Minecraft-Tools JAR inspector','Практически проверено','cycles/019/jar-inspector-results.json','Actual external tool: own Wisp JAR and 3 controlled fixtures; 6 checks, expected malformed exit2.'),
('ИИ','Minecraft-Tools diagnostic Skills','Исходники изучены','cycles/019/external-sources.json','Pinned jar/log tools; actual jar tool trial; unknown license, no redistribution.'),
('ИИ','MineMind quest graph and planner','Исходники изучены','cycles/019/source-api-index.json','Actual graph parser and LLM planner separation; no model/game execution.'),
('Инструменты','AutoQuestGen curated progression','Исходники изучены','cycles/019/external-sources.json','Actual curated opening steps and test sources; not executed.'),
('Сборки','Arcane Frontiers chapter comparison','Практически проверено','cycles/019/pack-study.json','75 quests in 3 actual chapters parsed; 40 checkmark, 34 item, 1 advancement, sample not playtest.'),
('Доказательства','Cycle 019','Готово','cycles/019/RESEARCH.md','Verified native predicate, external inspector and purposeful quest chapter.'),
('Доказательства','Cycle 020','Готово','CONTINUE.md','Next actual playable qualification, explicit gates.')]
for category,title,status,url,detail in updates:
 x=dict(category=category,title=title,status=status,url=url,detail=detail)
 for arr in (catalog,sources):
  ids=[i for i,y in enumerate(arr) if y['title']==title]
  if ids:arr[ids[0]]=x
  else:arr.append(x)
for x in comp:
 if x['title']=='Творческое производство':x['detail']='Wisp compiled candidate and separate seal visual pack, native threshold boundaries verified, no rendering.'
 if x['title']=='Специализированные ИИ и MCP':x['detail']='Actual external JAR inspector comparison, exact KubeJS signatures, source study of MineMind/AutoQuestGen; no generated ProbeJS declarations.'
 if x['title']=='Архитектура игровых продуктов':x['detail']='Harbor event-based 7-quest chapter candidate, stable IDs and optional paths; Wisp visual pack; no playtest/release.'
write(r/'mastery/catalog.json',catalog);write(r/'sources.json',sources);write(r/'competencies.json',comp)
sk=s/'SKILL.md';v=sk.read_text(encoding='utf8').replace('# Minecraft Engineering — 0.18.0','# Minecraft Engineering — 0.19.0');assert '## Cycle 019' not in v
sk.write_text(v+'\n## Cycle 019 — native visual predicate and purposeful quest design (0.19.0)\nRead PLAYABLE_QUALIFICATION_RU.md. Actual BakedOverride 6 boundary checks, exact KubeJS Java signatures, Harbor seven advancement tasks and upstream SNBT/validation, external inspector 6 checks, pinned source review. No game, actual rendering, ProbeJS dump or production changes.\n',encoding='utf8')
m=old;m['version']='0.19.0';m['assets']+=['PLAYABLE_QUALIFICATION_RU.md'];m['capabilities']+=['native_item_override_boundary','purposeful_advancement_quest_chapter','external_readonly_jar_inspector_comparison','exact_kubejs_java_contract'];m['evidence']+=['../cycles/019/'+f for f in ['wisp-visual.json','native-overrides.json','api-evidence.json','harbor-quest-results.json','jar-inspector-results.json','pack-study.json','external-sources.json']];m['limitations']+=['Wisp paper override pack may conflict and not render tested','Harbor chapter selected static validation not FTB runtime','KubeJS bytecode not actual Rhino or ProbeJS bindings'];write(s/'manifest.json',m)
def site(name,data):
 f=r/name;h=f.read_text(encoding='utf8');(c/(name+'.before')).write_text(h,encoding='utf8')
 h=h.replace('0.18.0','0.19.0',1).replace('CYCLE 018','CYCLE 019')
 if name=='mastery.html':
  h=h.replace('<h2>Библиотека','<p><a href="cycles/019/harbor-chapter/preview.html">Harbor: жизнь у берега</a> · 7 автоматических условий, 4 необязательных цели. <a href="cycles/019/wisp-seal-visual.zip">Wisp: отдельный ресурс-пак</a> · нативные границы проверены, без игрового рендера.</p><h2>Библиотека',1)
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
prev=r/'archives/MinecraftEngineeringLab_018.zip';out=r/'archives/MinecraftEngineeringLab_019.zip';assert not out.exists()
changed={f.relative_to(r).as_posix():f for f in [r/'CURRENT_STATE.md',r/'CONTINUE.md',r/'sources.json',r/'competencies.json',r/'mastery/catalog.json',r/'index.html',r/'mastery.html',s/'SKILL.md',s/'manifest.json',s/'PLAYABLE_QUALIFICATION_RU.md']}
for f in c.rglob('*'):
 if f.is_file() and 'upstream' not in f.relative_to(c).parts and '__pycache__' not in f.parts and not f.name.endswith('.before') and not f.name.endswith('.html.js'):changed[f.relative_to(r).as_posix()]=f
with zipfile.ZipFile(prev) as old,zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 assert old.testzip() is None
 for n in old.namelist():
  if n not in changed:z.writestr(n,old.read(n))
 for n,f in changed.items():z.write(f,n)
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None and all(n in z.namelist() for n in changed)
 result={'version':m['version'],'sources':len(sources),'mastery':len(catalog),'competencies':len(comp),'assets':len(pins),'entries':len(z.namelist()),'bytes':out.stat().st_size,'sha256':sha(out),'browser':check['browser'],'sourceFiles':sum(len(x['files']) for x in ext)}
print(json.dumps(result,ensure_ascii=True))
