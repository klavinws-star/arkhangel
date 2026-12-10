from pathlib import Path
import json,hashlib,zipfile,subprocess,re
r=Path(__file__).parent.parent.parent;c=r/'cycles/017';s=r/'skill'
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2),encoding='utf8')
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
e=read(c/'ensemble-results.json');p=read(c/'pbr-results.json');a=read(c/'api-crosscheck.json');ext=read(c/'external-sources.json')
assert e['blocks']==582 and e['walkableFloorCells']==219 and sha(c/'world-design/tide_hamlet.nbt')==e['sha256']
assert p['pixels']==1024 and all(sha(c/'materials'/n)==v for n,v in p['files'].items())
assert len(a['checks'])==3 and all(x['confirmedBoth'] for x in a['checks']) and a['negativeWrongDescriptorRejected']
report="""# Cycle 017 — bounded world design, materials and API evidence
2026-12-10. Independent laboratory only. Read cycle016, CURRENT_STATE, CONTINUE and current skill references. Physical free memory observed 2635836 KiB initially, 1901560 during state read, later 2658456/2866432/2618932. Game gate 6 GiB not satisfied. No game, full build, GPU renderer, browser, heavy decompilation or EULA acceptance. No production changes.
## Tide Hamlet
Actual Deepslate 0.27.3 reused from pinned cycle015 installation; source shelter NBT SHA verified; no entity or block-entity payload. Three repeated shelters rotated clockwise90, counterclockwise90 and unrotated around a plaza, with boardwalk and dock piles. Actual Structure.transform, NbtFile writer/readback and Structure.fromNbt. Size29x8x26, 582 unique blocks, 6 palette entries, 219 connected floor cells with two-block headroom; all three door positions reachable in static 2D floor model. Deliberate overlap and out-of-bounds denied. No directional property rotation supported beyond vertical axis/up facing; source states satisfy restriction. Repeated houses are prototype, not differentiated finished architecture. Sparse omissions not explicitly cleared; no terrain conformity, block support simulation or mob pathfinding. No WorldEdit/Axiom/WorldPainter execution.
## LabPBR
Original 32x32 Wisp atlas reused. Material palette explicitly authored, seven distinct labels, 1024 pixels. DirectX XY normal, AO blue, height alpha; specular perceptual smoothness, F0/metal, porosity, emission. Brass custom metal green255; glass dielectric green10; emission alpha255 sentinel for non-emitting, selected luminous glass and ember values 90/205. Height gradients clamped inside each 8x8 UV tile. PNG CRC, dimensions, data, per-pixel channels checked; deliberately changed emission fails. No shader/GeckoLib texture binding, no PBR render; no new model registration or behavior. LabPBR source https://shaderlabs.org/wiki/LabPBR_Material_Standard and https://shaders.properties/current/how-to/pbr_standards/.
## Exact Java API crosscheck
Actual javap -s -p on cached original Minecraft1.21.1 obfuscated client and pinned pre-patch mapped JAR; no decompile, 96MiB heap, one active processor, 15s timeout. Prior scoped mapping results independently checked H()I -> getCount()I, e(I)V -> setCount(I)V, e()Z -> isEmpty()Z. Both owners and descriptors present in bytecode, wrong descriptor (Z)I absent. Evidence raw javap and hashes. No newly generated ProbeJS declarations or complete MCP comparative execution.
## External sources
embeddedt/mcdev-mcp OSL-3.0 at ab157d72dfcde23079f1c4fca464473d4f4a7c97. Actual ExternalJVMTool source stages cache via temp file and atomic move, launches child JVM, drains stdout/stderr; reviewed download code has no visible HTTP status/digest verification before rename. GetMinecraftSourcesTool uses NeoFormRuntime2.0.31. SearchMappingsTool uses MappingIO and namespace providers, upstream test for exact field mapping. Not built/run; no wholesale permission whitelist or heavy source download. langyo/minecraft-mod-mcp Apache-2.0 at 87736bfb3bea9b9d4da33c4c2eaffc2959ff0481. Actual TypeScript transport registers handlers, stdio closes process at input close but launched game/server detached, continues; process lifetime must be supervised independently. Scanner and bridge sources retained locally, no mod installed/launch/network bridge enabled. Bliss at 1f56661bbdbc1fd89ecad77703dbbd405ceddbd7, license metadata unknown. Initial guide search failed to find matching entries, extra request yielded empty localized guide and error if recorded; do not claim inspected complete guide. Official Bliss page faux peaceful difficulty and accessibility; Cottage Witch 2 official guided exploration/home/witchcraft, vanilla progression largely intact. Anecdotal player feedback praises tutorial quests without mandatory ages; not consensus. Genre design recommendation: optional activity paths, low-pressure discovery, helpful guide rather than mandatory checklist. No copied upstream content. Source URLs https://github.com/embeddedt/mcdev-mcp https://github.com/langyo/minecraft-mod-mcp https://github.com/VazkiiMods/Bliss https://bliss.violetmoon.org/ https://www.curseforge.com/minecraft/modpacks/cottage-witch-2-fabled-wylds https://www.reddit.com/r/feedthebeast/comments/1mha1pd/.
## Product and constraints
Harbor 0.3.0, Workshop 0.3.0, Emberwatch 0.2.0 unchanged. Ensemble/materials are independent candidates. No actual player feedback, GameTest, PackTest execution, save/reload, FPS/TPS, complete ProbeJS, PBR rendering, entity registration, actual world editor use. Avoid further heavy tests under low memory. Preserve previous verified archive and exact source evidence.
"""
report+="\nSource downloads: "+json.dumps([{'repo':x['repo'],'files':len(x['files']),'error':x.get('error'),'extraError':x.get('extraError')} for x in ext],ensure_ascii=False)+"\n"
(c/'RESEARCH.md').write_text(report,encoding='utf8')
(s/'WORLD_ART_RU.md').write_text("""# Modular world design and LabPBR qualification
Use existing Deepslate transforms and native NBT read/write with exact pinned source; verify bounds and unique occupied positions before composition. Declare property transform support explicitly. Static connected walkable floor does not prove live navigation, ground support, terrain fit or block placement. Preserve sparse omission semantics, use isolated placement only.
LabPBR data maps: distinguish authored albedo, normal XY, AO, height, perceptual smoothness, metallic/F0, porosity and emission. Avoid height discontinuity across independent atlas tiles. Verify PNG integrity, exact map size, per-pixel channels and negative inputs. No shader support claim until target Iris/GeckoLib render is observed.
API: prefer pinned owner+descriptor plus actual javap on the target artifact over broad decompilation or ambiguous names. Study external tools' download and process policies; verify hashes and scope; a bridge quitting does not prove game process termination. No blanket grants.
""",encoding='utf8')
(r/'CURRENT_STATE.md').write_text("# ARKHANGEL Minecraft Modpack Mastery Lab — 0.17.0 experimental\nCycle017: Tide Hamlet original modular NBT ensemble 582 blocks, 219 connected floor cells, no collisions; actual Deepslate roundtrip. Wisp LabPBR authoring and 1024 per-pixel checks, negative emission denied; no shader render. Actual javap 3 scoped method pairs verified in original and mapped jars, wrong descriptor absent. Pinned embeddedt/langyo source study, Bliss/Cottage Witch design references. No game/PackTest, new MCP runtime, complete ProbeJS, entity registration or actual world placement. Low RAM, no production or pack version changes. See cycles/017/RESEARCH.md and skill/WORLD_ART_RU.md.\n",encoding='utf8')
(r/'CONTINUE.md').write_text("""# Cycle 018 — targeted professional development and safe runtime
Read Skill 0.17.0, CURRENT_STATE.md, all method references, cycle017 evidence. Broad mastery, Kingdoms only optional transfer.
1. Check resources and approved EULA/account first. If safe, prioritize one real isolated startup, PackTest positive/negative, actual world/advancement events, save/reload and performance. If not, stop before launch; no repeated heavy attempts.
2. Finish small exact-version API and actual ProbeJS declaration comparison; investigate professional AI and ready skills on bounded examples. embeddedt/langyo source studied; execute only in safe isolated environment, verify artifact pins, scope and child process cleanup. Prefer direct bytecode to full decompilation.
3. Build and verify actual Wisp registration and behavior for one explicitly selected loader when safe; test LabPBR material binding and rendering, not only channel data. Study high-quality asset references and UI.
4. Refine Tide Hamlet with distinct buildings, realistic terrain and purposeful gameplay; test native/world-editor placement, state rotations, sparse/dense semantics and traversal. Learn WorldEdit/Axiom/WorldPainter practically only if resources permit.
5. Study independent genre products through actual sources and player feedback. Use useful lessons without forced grind; only meaningful verified product updates.
6. Maintain Skill, site, evidence and cumulative archive. No production changes, no unsupported runtime or superiority claims.
""",encoding='utf8')
(c/'START_PROMPT.md').write_text('Cycle 017: bounded modular world design, LabPBR, exact API crosscheck, professional source study; no production edits.\n',encoding='utf8')
catalog=read(r/'mastery/catalog.json');sources=read(r/'sources.json');comp=read(r/'competencies.json')
updates=[
('Инструменты','Exact bytecode API crosscheck','Практически проверено','cycles/017/api-crosscheck.json','Three owner/descriptor pairs on original and mapped bytecode, wrong descriptor absent.'),
('Творчество','Lantern Wisp LabPBR data maps','Библиотечно проверено','cycles/017/pbr-results.json','1024 texels, seven authored materials, negative emission check; no shader render.'),
('Геймдизайн','Tide Hamlet modular ensemble','Библиотечно проверено','cycles/017/world-design/tide_hamlet.nbt','Actual Deepslate transforms and NBT, 582 blocks, 219 connected floor positions; no placement.'),
('ИИ','embeddedt mcdev-mcp source review','Исходники изучены','cycles/017/external-sources.json','MappingIO, NeoFormRuntime and subprocess/cache architecture; not executed.'),
('ИИ','langyo Minecraft Mod MCP source review','Исходники изучены','cycles/017/external-sources.json','Bridge/stdio and detached game lifecycle; not executed.'),
('Сборки','Bliss and Cottage Witch cozy design','Кандидат','cycles/017/RESEARCH.md','Public design and anecdotal feedback; incomplete Bliss source sample.'),
('Доказательства','Cycle 017','Готово','cycles/017/RESEARCH.md','Actual results and resource limits.'),
('Доказательства','Cycle 018','Готово','CONTINUE.md','Next safe runtime and creative integration.')]
for category,title,status,url,detail in updates:
 x=dict(category=category,title=title,status=status,url=url,detail=detail)
 for arr in (catalog,sources):
  ids=[i for i,y in enumerate(arr) if y['title']==title]
  if ids:arr[ids[0]]=x
  else:arr.append(x)
for x in comp:
 if x['title']=='Творческое производство':x['detail']='Native GeckoLib asset bake plus authored LabPBR maps, no actual shader render.'
 if x['title']=='Специализированные ИИ и MCP':x['detail']='Exact bytecode crosscheck of scoped mapping; embeddedt/langyo source review, no new runtime.'
 if 'мир' in x['title'].lower() or 'структур' in x['title'].lower():x['detail']='Modular Deepslate ensemble, collision and static floor checks, no terrain placement.'
write(r/'mastery/catalog.json',catalog);write(r/'sources.json',sources);write(r/'competencies.json',comp)
sk=s/'SKILL.md';v=sk.read_text(encoding='utf8').replace('# Minecraft Engineering — 0.16.0','# Minecraft Engineering — 0.17.0');assert '## Cycle 017' not in v
sk.write_text(v+'\n## Cycle 017 — modular world design and material study (0.17.0)\nRead WORLD_ART_RU.md. Deepslate modular ensemble NBT, exact bytecode mapping crosscheck and authored LabPBR channel maps. Source study of embeddedt and langyo. No game, actual PBR render, entity registration or new MCP execution; memory gate blocked.\n',encoding='utf8')
m=read(s/'manifest.json');m['version']='0.17.0';m['assets']+=['WORLD_ART_RU.md'];m['capabilities']+=['modular_deepslate_ensemble','labpbr_channel_authoring','exact_bytecode_mapping_crosscheck'];m['evidence']+=['../cycles/017/'+f for f in ['ensemble-results.json','pbr-results.json','api-crosscheck.json','external-sources.json']];m['limitations']+=['static modular floor check not live navigation','LabPBR channel maps not shader-rendered','embeddedt/langyo source review only'];write(s/'manifest.json',m)
def site(name,data):
 f=r/name;h=f.read_text(encoding='utf8');(c/(name+'.before')).write_text(h,encoding='utf8')
 h=h.replace('0.16.0','0.17.0',1).replace('CYCLE 016','CYCLE 017')
 if name=='mastery.html':
  h=h.replace('<h2>Библиотека','<p><a href="cycles/017/world-design/tide_hamlet.nbt">Tide Hamlet NBT</a> · 582 блока, статическая проверка проходов. <a href="cycles/017/materials/lantern_wisp_n.png">LabPBR normal</a> / <a href="cycles/017/materials/lantern_wisp_s.png">specular</a> — без игрового рендера.</p><h2>Библиотека',1)
 start=h.index('const data=');end=h.index(';const $=',start)
 h=h[:start]+'const data='+json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+h[end:]
 # Validate JS syntax only; no headless browser at low RAM.
 script=re.search(r'<script>([\s\S]*?)</script>',h)[1];temp=c/(name+'.js');temp.write_text(script,encoding='utf8')
 result=subprocess.run(['node','--max-old-space-size=96','--check',str(temp)],capture_output=True,timeout=10)
 assert result.returncode==0,result.stderr.decode('utf8','replace')
 assert json.loads(h[h.index('const data=')+11:h.index(';const $=')])==data
 f.write_text(h,encoding='utf8')
site('mastery.html',catalog);site('index.html',sources+[dict(x,category='Компетенции',url='',detail=x.get('priority','')+' · '+x.get('detail','')) for x in comp])
pins=[dict(path=x,sha256=sha(s/x)) for x in m['assets']]
check={'version':m['version'],'sourceEntries':len(sources),'masteryEntries':len(catalog),'competencies':len(comp),'skillAssetPins':pins,'siteSyntax':'PASS','embeddedData':'PASS','browser':'NOT_RUN_LOW_RAM'}
write(c/'site-check.json',check)
# Preserve previous archive as immutable base. Replace only changed files; avoid walking dependencies.
prev=r/'archives/MinecraftEngineeringLab_016.zip';out=r/'archives/MinecraftEngineeringLab_017.zip'
assert not out.exists()
changed={f.relative_to(r).as_posix():f for f in [r/'CURRENT_STATE.md',r/'CONTINUE.md',r/'sources.json',r/'competencies.json',r/'mastery/catalog.json',r/'index.html',r/'mastery.html',s/'SKILL.md',s/'manifest.json',s/'WORLD_ART_RU.md']}
for f in c.rglob('*'):
 if f.is_file() and 'upstream' not in f.relative_to(c).parts and not f.name.endswith('.before') and not f.name.endswith('.html.js'):changed[f.relative_to(r).as_posix()]=f
with zipfile.ZipFile(prev) as old,zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 assert old.testzip() is None
 for n in old.namelist():
  if n not in changed:z.writestr(n,old.read(n))
 for n,f in changed.items():z.write(f,n)
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 assert all(n in z.namelist() for n in changed)
 result={'version':m['version'],'sources':len(sources),'mastery':len(catalog),'competencies':len(comp),'assets':len(pins),'entries':len(z.namelist()),'bytes':out.stat().st_size,'sha256':sha(out),'browser':'NOT_RUN_LOW_RAM','sourceDownloads':[(x['repo'],len(x['files']),x.get('extraError')) for x in ext]}
print(json.dumps(result,ensure_ascii=True))
