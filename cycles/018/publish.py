from pathlib import Path
import json,hashlib,zipfile,subprocess,re,shutil
r=Path(__file__).parent.parent.parent;c=r/'cycles/018';s=r/'skill'
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2),encoding='utf8')
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
w=read(c/'wisp-compile.json');mio=read(c/'mappingio-results.json');q=read(c/'quest-comparison.json');h=read(c/'hamlet-refined.json');ext=read(c/'external-sources.json')
assert w['exit']==0 and len(w['classes'])==5 and sha(Path(w['jar']))==w['jarSHA256']
assert mio['exit']==0 and len(mio['passes'])==4 and not q['cleanFindings'] and len(q['negativeCases'])==4
assert h['blocks']==628 and h['connectedFloorCells']==239 and sha(c/'world-design/tide_hamlet_refined.nbt')==h['sha256']
# Self-contained recipe: exact bytes already executed by native Recipe.CODEC in cycles 015/016.
project=c/'wisp-mod';resources=project/'src/main/resources'
prior=r/'cycles/014/experiments/emberwatch/lab-content/emberwatch-milestones.zip'
assert sha(prior)==read(r/'cycles/015/recipe-vanilla.json')['sourceSHA256']
with zipfile.ZipFile(prior) as z:recipe=z.read('data/emberwatch/recipe/field_seal.json')
rp=resources/'data/masterywisp/recipe/guide_seal.json';rp.parent.mkdir(parents=True,exist_ok=True);rp.write_bytes(recipe)
# Keep same component and translation key: existing game-native predicate/recipe proof applies to identical JSON.
for lang,label in [('en_us','Field Seal'),('ru_ru','Печать Дозора')]:
 p=resources/'assets/masterywisp/lang'/f'{lang}.json';d=read(p);d['item.emberwatch.field_seal']=label;write(p,d)
out=project/'masterywisp-0.1.0-content-candidate.jar'
assert not out.exists()
with zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED) as z:
 for root in [project/'classes',resources]:
  for x in root.rglob('*'):
   if x.is_file():z.write(x,x.relative_to(root).as_posix())
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 assert z.read('data/masterywisp/recipe/guide_seal.json')==recipe
 assert len([n for n in z.namelist() if n.endswith('.class')])==5
 content={'jar':str(out),'sha256':sha(out),'recipeSHA256':hashlib.sha256(recipe).hexdigest(),'recipeID':'masterywisp:guide_seal','classes':5,'scope':'compiled classes + identical previously native-tested recipe JSON in separate namespace; not runtime/modpack tested','limitations':['NeoForge 21.1.251 only, not current Fabric Emberwatch','no natural spawn or egg; operator summon for lab','no bundled paper override or PBR integration; seal may look like paper','no automatic registration/actual pathfinding/save reload tested','compile classpath contains launcher libraries, not official Gradle build']}
write(c/'wisp-content.json',content)
(project/'README_RU.md').write_text("""# Mastery Wisp 0.1.0 — лабораторный кандидат
Minecraft 1.21.1 / NeoForge 21.1.251 / GeckoLib 4.9.6. Это не готовый релиз и не мод Fabric.
Скомпилированный кандидат содержит регистрацию, атрибуты, рендерер, модель, анимацию, локализацию и рецепт печати (бумага, медь, аметист). Рецепт побайтно совпадает с ранее проверенным штатным Minecraft рецептом. Отдельная регистрация рецепта в работающем NeoForge не проверена. Обычная бумага не привязывает духа. Печать без отдельного ресурс-пака выглядит как бумага.
В разрешённом отдельном экземпляре игры оператор может призвать /summon masterywisp:lantern_wisp. ПКМ печатью в основной руке: первая привязка к игроку, затем переключение следования; чужой UUID отклоняется серверным кодом. Следование обновляется раз в 20 тиков, только при наличии живого владельца не дальше 12 блоков и не ближе 2; не содержит принудительной телепортации или самостоятельного спавна. Проверить на настоящем сервере: регистрация, отрисовка, правильная/неправильная печать, другой игрок, препятствия, удаление владельца, режим ожидания, перезагрузка мира и NBT. Клиентское поле владельца не синхронизировано — сервер авторитетен, поведение интерфейса требует проверки. Не подключать к существующим сборкам до испытания. Никаких утверждений о реальном игровом поведении.
""",encoding='utf8')
report="""# Cycle 018 — compiled independent entity, professional quest tooling and MappingIO
2026-12-10. State reviewed 0.17.0, cycle017 references and prior pinned evidence. Initial free RAM 7678116 KiB, later 6539428, 6144500, 5699344, 5622816. No eula.txt found in laboratory scan. No game/server/client launch or acceptance of EULA; no PackTest runtime, no actual FPS/TPS. No production writes or package version bumps.
## Independent Java entity
Mastery Wisp 0.1.0 separate NeoForge 21.1.251 + GeckoLib 4.9.6 candidate. Used cached mapped merged 21.1.251, exact cached 21.1.251 universal/FML4.0.44/bus8.0.5 from POM where found, previously pinned GeckoLib and launcher libraries. All actual classpath hashes saved. javac 21 -J-Xmx384m -proc:none --release21 exit0, five classes, two deprecation warnings for EventBusSubscriber bus attribute. Not a complete Gradle/ModDevGradle build; mixed auxiliary classpath. Three authored classes WispMod, LanternWisp, WispClient. DeferredRegister, attribute creation listener, Dist.CLIENT renderer, GeoModel resource identifiers, GeckoLib animation. Server owner UUID and follow flag persisted in NBT, interaction requires paper custom_model_data13013, other owner denied; FlyingMoveControl and FlyingPathNavigation; owner lookup every20 ticks, stops if absent/spectator/dead/outside12/inside2. No natural spawn or teleport. Actual registry/AI navigation/collision/client ownership UX/NBT save-reload not executed. Client owner not synced, server is authority. Candidate recipe copied byte-identical from previously executed Emberwatch recipe into masterywisp namespace, own localization. Two JARs retained compile-only original and content candidate; exact zip contents/CRC/hash verified. No PBR shader binding or paper custom model override included, visual rendering untested. Not integrated into Fabric Emberwatch.
## Actual MappingIO
Reused relocated net.fabricmc.loader.impl.lib.mappingio inside pinned Fabric Loader 0.19.3, actual MappingReader and MemoryMappingTree on official Mojang 1.21.1 client map. 8269 classes. Exact named owner/descriptor getCount()I->H, setCount(I)V->e, isEmpty()Z->e; wrong descriptor rejected. Four checks. Independent agreement with ModLens scoped wrapper and cycle017 javap. No decompilation. Relocated API is loader internal, not stable; no full source namespace remapper. ProbeJS official docs and exact repo README/LICENSE reviewed, no generated declarations available; no KubeJS runtime or complete ProbeJS comparison. 
## Actual professional quest tooling
Pinned Mysticpasta1/QuestGen c2c805341026e8b7768ab59ac07d070023ed2e90 MIT, names.py/generate.py and docs; no pickle loading. Actual names.obtainable on controlled explicit evidence with synthetic config adapter: debug_card rejected, test_sword with result evidence accepted, blood_test_tube accepted, ordinary nonexistent item also accepted. This function is a heuristic filter, not registry validator or full generator, does not imply project itself creates invalid IDs. Actual is_name accepts normal name and rejects format string. QuestGen architecture snapshots chapters and uses runtime registry/tags when available; review evidence before using full generator.
Pinned Zatho-Volkith/ftb-universal-questbook c9ad273e530873e8d62643efa3b6e72d105f111c; GitHub license NOASSERTION but actual LICENSE MIT including quest content. Actual qid/snbt and selected validate functions imported with pinned compose.py; original three-quest Harbor concept, deterministic positive signed IDs, SNBT write/read, zero findings in four selected checks. Four isolated negative cases detected: missing dependency, overlapping positions, unsupported stage task, incorrect ampersand. Not full validator test suite or native FTB runtime. Library uses module slots and optional chapters; collision with arbitrary external IDs still requires global check. ParticleG/ftb-quests ready Skill MIT exact commit reviewed, not blindly installed. 
## World design
Tide Hamlet original sparse NBT verified by hash, existing Deepslate actual read/write. Replaced 161-block duplicate eastern house with open boatwright hall (larger gabled roof, workbench, barrel, supported lantern). Added cobblestone beacon pavilion west of dock with posts and slab canopy. 29x10x26, 628 occupied cells, eight palette states, 239 connected floor cells, four target areas reachable under simplified 2-block headroom rule; lantern support positions checked. Actual Structure.fromNbt after write. No terrain fit, live pathfinding, WorldEdit/Axiom/WorldPainter, or actual game placement. Sparse omission remains. 
## Professional game design
Corrected Bliss source retrieval with exact English entries, five guide examples on animal transport, automation, breeding, beacons and inventory; tied to prior accomplishments, optional useful hints. No copying texts. Blightfall official Technic and lead designer describe custom world + progression, anecdotal player discussion values unified narrative/exploration/crafting: teach through purposeful recovery, not generic collection. No playtest or representative survey. Use optional modular objectives and real event/registry evidence in future Harbor/Emberwatch; Workshop remains distinct technical genre.
Sources: https://github.com/Mysticpasta1/QuestGen ; https://github.com/Zatho-Volkith/ftb-universal-questbook ; https://github.com/ParticleG/ftb-quests ; https://github.com/VazkiiMods/Bliss ; https://github.com/Prunoideae/ProbeJS ; https://kubejs.com/wiki/addons/probejs/ ; https://github.com/bernie-g/geckolib/wiki/Custom-GeckoLib-Entity/92c148615bb187a434d77267c8d991cfac55ba07 ; https://www.technicpack.net/modpack/blightfall ; https://www.talonos.net/blightfall.html ; https://www.reddit.com/r/feedthebeast/comments/1lzwuu8/. Source files stored locally with exact commit/hash, excluded from portable archive; no external executables bundled. 
## Limits
No approved lab EULA found, no runtime. Actual game playtesting, ProbeJS generated types, PBR rendering, entity registration, world placement, and full world editors remain pending. User's instruction to limit PC load and connector budget; no additional heavy decompilation. Harbor 0.3.0, Workshop 0.3.0, Emberwatch 0.2.0 unchanged. Standalone Wisp candidate and refined NBT are not releases. 
"""
(c/'RESEARCH.md').write_text(report,encoding='utf8')
(s/'MOD_PRODUCTION_RU.md').write_text("""# Mod production, exact API and quest authoring
Use exact loader version and verified classpath, distinguish javac, packaged JAR, Gradle build, mod discovery and gameplay. Separate client renderer with side-specific subscriber. Register entity and attributes on mod bus; pin GeckoLib major API. Persist owner and mode, verify authority on server, never count manual compile as navigation or persistence proof. Independent Wisp candidate requires full runtime tests; see cycles/018/wisp-mod/README_RU.md.
MappingIO actual relocated parser in Fabric Loader 0.19.3 agrees with exact owner/descriptor ModLens and javap. Prefer supported standalone MappingIO when available. Internal relocated packages can change.
QuestGen's obtainable heuristic must never stand in for registered item and recipe reachability. No untrusted pickle files. Universal Questbook selected checks and deterministic IDs tested against positive and negative original SNBT. Reuse verified tools, not arbitrary quest mass generation. Full global IDs, registry/task support and actual game completion still required.
Design: optional guidance and specific meaningful activity, diversify architecture by function. Verify static walkability separately from terrain and real pathfinding. No unsupported game/visual claims.
""",encoding='utf8')
(r/'CURRENT_STATE.md').write_text("# ARKHANGEL Minecraft Modpack Mastery Lab — 0.18.0 experimental\nCycle018: independent Mastery Wisp 0.1.0 Java compile 5 classes, NeoForge21.1.251 GeckoLib4.9.6, registration/renderer/owner/follow/NBT code, separate recipe-bearing JAR. Not runtime tested. Native MappingIO 8269 classes, exact 3 method pairs and negative. Actual QuestGen heuristic and Universal Questbook ID/SNBT/layout validation, four injected defects found. Tide Hamlet refined 628 blocks, 239 connected floor positions, four zones; actual Deepslate roundtrip. English Bliss source examples and Blightfall design studied. No game/PackTest, ProbeJS generated declarations, shader render or placement; no approved separate EULA found. No production changes. See cycles/018/RESEARCH.md and skill/MOD_PRODUCTION_RU.md.\n",encoding='utf8')
(r/'CONTINUE.md').write_text("""# Cycle 019 — focused playable qualification
Read Skill 0.18.0, CURRENT_STATE.md, MOD_PRODUCTION_RU.md, previous methods and cycle018 evidence. Kingdoms only optional transfer.
1. Prioritize a real isolated approved game environment with sufficient resources. Never accept EULA on operator's behalf; if missing, prepare precise instructions and record blocker. Test PackTest positive/negative, actual world and save/reopen, real triggers and performance.
2. Qualify standalone Wisp with exact NeoForge 21.1.251/GeckoLib4.9.6 full build and runtime. Verify registration, renderer, seal recipe, server ownership, multiplayer denial, navigation and collision, persistence. Fix client synchronization if necessary; no automatic spawn. Test PBR with target renderer, not merely maps.
3. Finish actual ProbeJS declaration / KubeJS type and Java comparison on small independent sample. Reuse MappingIO, javap, vetted MCPs; no heavy decompile or unsafe external script. Learn QuestGen and Universal Questbook through actual registry/availability and full validator, preserving licenses and stable IDs.
4. Refine independent world design for terrain, differentiated structures and actual placement; use existing professional editors if safe, no unsupported format/placement claims. Study magic/RPG, story and cozy design via accessible original sources and player feedback.
5. Produce meaningful verified independent gameplay improvements, not more superficial versions. Preserve source, failures, skill, catalog, site and cumulative archive. Respect computer and connector budget; no production Kingdoms/ARKHANGEL changes.
""",encoding='utf8')
(c/'START_PROMPT.md').write_text('Cycle 018: independent compiled entity, exact MappingIO, quest tools, differentiated architecture and source study. No production writes.\n',encoding='utf8')
catalog=read(r/'mastery/catalog.json');sources=read(r/'sources.json');comp=read(r/'competencies.json')
updates=[
('Инструменты','Mastery Wisp Java compile candidate','Библиотечно проверено','cycles/018/wisp-compile.json','Five compiled classes, registration, renderer, server owner/follow/NBT code. No runtime.'),
('Творчество','Mastery Wisp standalone content candidate','Прототип проверен','cycles/018/wisp-mod/README_RU.md','Own JAR with model/animation and previously native-tested recipe bytes. NeoForge only; no gameplay.'),
('ИИ','Native MappingIO exact API','Практически проверено','cycles/018/mappingio-results.json','Actual loader-relocated MappingIO 8269 classes, 3 exact methods, negative descriptor.'),
('ИИ','QuestGen obtainability heuristic','Практически проверено','cycles/018/quest-comparison.json','Actual name filter with controlled evidence; ordinary nonexistent ID passes. Need registry proof.'),
('Инструменты','Universal Questbook selected validation','Практически проверено','cycles/018/quest-comparison.json','Actual upstream qid/SNBT/layout/task/dependency/text checks; four defects detected.'),
('ИИ','ParticleG FTB Quests Skill','Исходники изучены','cycles/018/external-sources.json','Pinned MIT ready skill, not installed or executed.'),
('Геймдизайн','Tide Hamlet differentiated ensemble','Библиотечно проверено','cycles/018/world-design/tide_hamlet_refined.nbt','628 blocks, four connected activity zones, no live placement.'),
('Сборки','Bliss English guide and Blightfall design','Исходники изучены','cycles/018/RESEARCH.md','Actual guide samples, separate public narrative study; no playtest.'),
('Доказательства','Cycle 018','Готово','cycles/018/RESEARCH.md','Verified compile, MappingIO, quest tools, world design.'),
('Доказательства','Cycle 019','Готово','CONTINUE.md','Next focused playable qualification.')]
for category,title,status,url,detail in updates:
 x=dict(category=category,title=title,status=status,url=url,detail=detail)
 for arr in (catalog,sources):
  ids=[i for i,y in enumerate(arr) if y['title']==title]
  if ids:arr[ids[0]]=x
  else:arr.append(x)
for x in comp:
 if x['title']=='Творческое производство':x['detail']='Wisp model/animation integrated into compiled NeoForge candidate; no actual shader rendering or game registration.'
 if x['title']=='Специализированные ИИ и MCP':x['detail']='Actual MappingIO and professional quest tool function comparisons; ProbeJS generated declarations pending.'
 if x['title']=='Архитектура игровых продуктов':x['detail']='Independent compiled Wisp candidate and refined Tide Hamlet; no playtest or release.'
 if 'мир' in x['title'].lower() or 'структур' in x['title'].lower():x['detail']='Differentiated Deepslate ensemble, four connected zones; no terrain placement.'
write(r/'mastery/catalog.json',catalog);write(r/'sources.json',sources);write(r/'competencies.json',comp)
sk=s/'SKILL.md';v=sk.read_text(encoding='utf8').replace('# Minecraft Engineering — 0.17.0','# Minecraft Engineering — 0.18.0');assert '## Cycle 018' not in v
sk.write_text(v+'\n## Cycle 018 — independent mod and quest tooling (0.18.0)\nRead MOD_PRODUCTION_RU.md. Five Java classes compiled and candidate JAR with previously native-tested recipe; no runtime. Actual MappingIO, Universal Questbook selected checks, QuestGen name heuristic, differentiated NBT ensemble. No game, ProbeJS declarations or PBR render.\n',encoding='utf8')
m=read(s/'manifest.json');m['version']='0.18.0';m['assets']+=['MOD_PRODUCTION_RU.md'];m['capabilities']+=['independent_geckolib_entity_compile_candidate','native_mappingio_exact_lookup','upstream_quest_validator_comparison','differentiated_ensemble'];m['evidence']+=['../cycles/018/'+f for f in ['wisp-compile.json','wisp-content.json','mappingio-results.json','quest-comparison.json','hamlet-refined.json','external-sources.json']];m['limitations']+=['Wisp compiled but no Gradle/full runtime or entity registration','quest selected checks not whole library nor actual FTB runtime','no confirmed separate lab EULA'];write(s/'manifest.json',m)
def site(name,data):
 f=r/name;html=f.read_text(encoding='utf8');(c/(name+'.before')).write_text(html,encoding='utf8')
 html=html.replace('0.17.0','0.18.0',1).replace('CYCLE 017','CYCLE 018')
 if name=='mastery.html':
  html=html.replace('<h2>Библиотека','<p><a href="cycles/018/wisp-mod/README_RU.md">Mastery Wisp: отдельный компиляционный кандидат</a> · NeoForge 21.1.251, без игрового испытания. <a href="cycles/018/world-design/tide_hamlet_refined.nbt">Tide Hamlet: обновлённый ансамбль</a> · 628 блоков.</p><h2>Библиотека',1)
 start=html.index('const data=');end=html.index(';const $=',start)
 html=html[:start]+'const data='+json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+html[end:]
 script=re.search(r'<script>([\s\S]*?)</script>',html)[1];temp=c/(name+'.js');temp.write_text(script,encoding='utf8')
 result=subprocess.run(['node','--max-old-space-size=96','--check',str(temp)],capture_output=True,timeout=10)
 assert result.returncode==0,result.stderr.decode('utf8','replace')
 assert json.loads(html[html.index('const data=')+11:html.index(';const $=')])==data
 f.write_text(html,encoding='utf8')
site('mastery.html',catalog);site('index.html',sources+[dict(x,category='Компетенции',url='',detail=x.get('priority','')+' · '+x.get('detail','')) for x in comp])
pins=[dict(path=x,sha256=sha(s/x)) for x in m['assets']]
check={'version':m['version'],'sourceEntries':len(sources),'masteryEntries':len(catalog),'competencies':len(comp),'skillAssetPins':pins,'siteSyntax':'PASS','embeddedData':'PASS','browser':'NOT_RUN_RESOURCE_BUDGET'}
write(c/'site-check.json',check)
# Immutable prior verified base; only new own source and candidate assets. Third-party sources retained on PC, not redistributed.
prev=r/'archives/MinecraftEngineeringLab_017.zip';out=r/'archives/MinecraftEngineeringLab_018.zip'
assert not out.exists()
changed={f.relative_to(r).as_posix():f for f in [r/'CURRENT_STATE.md',r/'CONTINUE.md',r/'sources.json',r/'competencies.json',r/'mastery/catalog.json',r/'index.html',r/'mastery.html',s/'SKILL.md',s/'manifest.json',s/'MOD_PRODUCTION_RU.md']}
for f in c.rglob('*'):
 if f.is_file() and 'upstream' not in f.relative_to(c).parts and '__pycache__' not in f.parts and 'classes' not in f.relative_to(c).parts and not f.name.endswith('.before') and not f.name.endswith('.html.js'):changed[f.relative_to(r).as_posix()]=f
with zipfile.ZipFile(prev) as old,zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 assert old.testzip() is None
 for n in old.namelist():
  if n not in changed:z.writestr(n,old.read(n))
 for n,f in changed.items():z.write(f,n)
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 assert all(n in z.namelist() for n in changed)
 result={'version':m['version'],'sources':len(sources),'mastery':len(catalog),'competencies':len(comp),'assets':len(pins),'entries':len(z.namelist()),'bytes':out.stat().st_size,'sha256':sha(out),'browser':check['browser'],'wispCandidateSHA256':content['sha256'],'sourceDownloads':[(x['repo'],len(x['files'])) for x in ext]}
print(json.dumps(result,ensure_ascii=True))
