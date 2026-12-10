from pathlib import Path
import sys,json,hashlib,zipfile,subprocess,copy,dataclasses,urllib.request,re,html
r=Path(__file__).parent.parent.parent;c=Path(__file__).parent
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf8')
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
# Pin existing Wisp candidate. No production writes or execution of the mod.
w=read(r/'cycles/018/wisp-content.json');jar=Path(w['jar']);assert sha(jar)==w['sha256']
base=Path(r'D:\MinecraftColony_1211')
v=base/'TLauncher/game/versions/1.21.1/1.21.1.jar'
with zipfile.ZipFile(jar) as z:
 assert z.testzip() is None
 recipe=json.loads(z.read('data/masterywisp/recipe/guide_seal.json'))
 assert hashlib.sha256(z.read('data/masterywisp/recipe/guide_seal.json')).hexdigest()==w['recipeSHA256']
 assert len([n for n in z.namelist() if n.endswith('.class')])==5
 print('Wisp recipe',json.dumps(recipe,ensure_ascii=True),flush=True)
# Build distinct optional lab resource pack; previous render/model unchanged.
original=r/'cycles/014/experiments/emberwatch/resourcepacks/emberwatch-brass-ember.zip'
dest=c/'wisp-seal-visual.zip'
with zipfile.ZipFile(v) as vanilla,zipfile.ZipFile(original) as src:
 paper=json.loads(vanilla.read('assets/minecraft/models/item/paper.json'))
 assert not paper.get('overrides'),'vanilla override unexpected'
 model=json.loads(src.read('assets/emberwatch/models/item/field_seal.json'))
 model['textures']={k:x.replace('emberwatch:','masterywisp:') for k,x in model['textures'].items()}
 fallback=copy.deepcopy(paper)
 paper['overrides']=[{'predicate':{'custom_model_data':13013},'model':'masterywisp:item/field_seal'},{'predicate':{'custom_model_data':13014},'model':'masterywisp:item/paper_fallback'}]
 with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as z:
  def put(n,d):z.writestr(n,json.dumps(d,ensure_ascii=False,indent=2).encode())
  put('pack.mcmeta',{'pack':{'pack_format':34,'description':'Mastery Wisp isolated seal visual'}})
  put('assets/minecraft/models/item/paper.json',paper)
  put('assets/masterywisp/models/item/paper_fallback.json',fallback)
  put('assets/masterywisp/models/item/field_seal.json',model)
  for n in ['field_seal.png','field_seal.png.mcmeta']:
   z.writestr('assets/masterywisp/textures/item/'+n,src.read('assets/emberwatch/textures/item/'+n))
 with zipfile.ZipFile(dest) as z:
  assert z.testzip() is None
  a=json.loads(z.read('assets/minecraft/models/item/paper.json'))['overrides']
  def choose(x):
   return next((e['model'] for e in reversed(a) if x>=e['predicate']['custom_model_data']),'minecraft:item/paper')
  boundaries={n:choose(n) for n in [0,13012,13013,13014,13015,20000]}
  assert boundaries[13013]=='masterywisp:item/field_seal' and all(m!='masterywisp:item/field_seal' for n,m in boundaries.items() if n!=13013)
write(c/'wisp-visual.json',{'priorJarSHA256':sha(jar),'priorResourcePackSHA256':sha(original),'vanillaSHA256':sha(v),'resourcePackSHA256':sha(dest),'boundaryModel':boundaries,'scope':'static override threshold model, original existing texture/model reused. Dedicated lab only, global paper model conflict possible, no shader or game render'})
# Actual bytecode, bounded heap, no decompile. Keep raw stdout and exact artifact pins.
cfg=read(r/'cycles/010/native-classpath-pins.json');assert sha(cfg['java'])==cfg['javaSHA256']
java=Path(cfg['java']).with_name('javap.exe')
mapped=base/'AI_Companion/gradle-cache/caches/neoformruntime/intermediate_results/rename_a150dee939e110bd0cdaab31cdefdf404a967c36_output.jar'
assert sha(mapped)==read(r/'cycles/015/recipe-vanilla.json')['renamedSHA256']
mods=base/'TLauncher/game/versions/Kingdoms1211-V11-WorldQA/mods'
kube=next(mods.glob('kubejs*.jar'))
# Inspect exact KubeJS classes; do not generate fake ProbeJS declarations.
with zipfile.ZipFile(kube) as z:
 names=z.namelist()
 classes=['dev.latvian.mods.kubejs.plugin.builtin.event.ServerEvents','dev.latvian.mods.kubejs.core.ItemStackKJS']
 candidates=[n[:-6].replace('/','.') for n in names if n.endswith('.class') and re.search(r'/recipe/(?:RecipesKubeEvent|RecipesEventJS|RecipeEventJS|KubeRecipeEventOps)\.class$',n)]
 classes+=candidates[:3]
def javap(name,cp,classes,flags):
 p=subprocess.run([str(java),'-J-Xmx96m','-J-XX:ActiveProcessorCount=1','-classpath',str(cp),*flags,*classes],capture_output=True,encoding='utf8',errors='replace',timeout=15)
 (c/(name+'.txt')).write_text(p.stdout+'\n'+p.stderr,encoding='utf8')
 return {'exit':p.returncode,'classes':classes,'sha256':sha(cp),'tail':p.stdout[:3500]}
# Gate separately using PowerShell memory check; skip if low.
mem=subprocess.run(['powershell.exe','-NoProfile','-Command','(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory'],capture_output=True,text=True,timeout=12)
ram=int(mem.stdout.strip()) if mem.returncode==0 and mem.stdout.strip().isdigit() else 0
api={'freeKiB':ram,'scope':'exact bytecode declarations only, no KubeJS runtime or ProbeJS dump'}
if ram>=2097152:
 api['kubejs']=javap('kubejs-api',kube,classes,['-s','-p'])
 api['itemOverrides']=javap('item-overrides',mapped,['net.minecraft.client.renderer.block.model.ItemOverrides','net.minecraft.client.renderer.block.model.ItemOverrides$BakedOverride'],['-p','-c'])
else:api['skipped']='low RAM'
write(c/'api-evidence.json',api);print('API',json.dumps(api,ensure_ascii=True),flush=True)
# Actual prior pinned Questbook code on independent original chapter.
u=r/'cycles/018/upstream/Zatho-Volkith--ftb-universal-questbook/tools'
pins=next(x for x in read(r/'cycles/018/external-sources.json') if x['repo']=='Zatho-Volkith/ftb-universal-questbook')
for f in pins['files']:
 if f['path'].startswith('tools/'):assert sha(u.parent/f['path'])==f['sha256']
sys.dont_write_bytecode=True;sys.path.insert(0,str(u))
import qid,snbt,validate
validate.REPO_ROOT=r
d=c/'harbor-chapter';d.mkdir(exist_ok=True)
# Independent parallel activity paths. Stable ids in a new chapter slot. No compulsory grind and no manual checkboxes.
design=[
('home','Дом, куда хочется вернуться','adventure/sleep_in_bed',0,0,None,'Найди место для дома и устрой безопасную ночёвку. Не нужен дорогой интерьер.'),
('fish','Первый улов','husbandry/fishy_business',0,3,None,'Рыбалка даёт еду без обязательного выращивания культур. Попробуй у берега.'),
('pond','Живой пруд','husbandry/tactical_fishing',3,3,'fish','Поймай рыбу ведром. Это начало собственного пруда; не обязательно для других занятий.'),
('garden','Свой огород','husbandry/plant_seed',0,6,None,'Посади семена. Маленький участок уже даёт основу хозяйства.'),
('animals','Забота о животных','husbandry/breed_an_animal',3,6,None,'Разведи животных, когда будет удобно. Огород может помочь с кормом, но не является условием.'),
('trade','Соседи и обмен','adventure/trade',0,9,None,'Найди поселение и попробуй обмен с жителем. Торговля остаётся альтернативой добыче.'),
('honey','Пасека без спешки','husbandry/safely_harvest_honey',3,9,None,'Добудь мёд безопасно, используя костёр. Это дополнительное занятие, а не обязательный этап.')]
ids={t[0]:qid.qid(0x71,2,'quest',owner=i+1) for i,t in enumerate(design)}
evidence=[];quests=[]
with zipfile.ZipFile(v) as z:
 for i,(k,title,adv,x,y,dep,desc) in enumerate(design):
  n='data/minecraft/advancement/'+adv+'.json';raw=z.read(n);obj=json.loads(raw)
  assert obj.get('criteria') and obj.get('requirements')
  evidence.append({'key':k,'id':'minecraft:'+adv,'sha256':hashlib.sha256(raw).hexdigest(),'triggers':sorted(set(q['trigger'] for q in obj['criteria'].values())),'requirements':obj['requirements']})
  q={'id':ids[k],'title':title,'description':[desc],'x':snbt.d(x),'y':snbt.d(y),'tasks':[{'id':qid.qid(0x71,2,'task',owner=i+1,index=1),'type':'advancement','advancement':'minecraft:'+adv}]}
  if dep:q['dependencies']=[ids[dep]]
  quests.append(q)
tree={'id':qid.qid(0x71,2,'chapter'),'filename':'harbor_life','title':'Harbor: жизнь у берега','quests':quests}
file=d/'harbor_life.snbt';file.write_text(snbt.dumps(tree),encoding='utf8');parsed=snbt.loads(file.read_text(encoding='utf8'))
def run(t):
 m=validate.LoadedModule(0x71,'harbor-life',{},d,chapter_number=2,chapters={file:t})
 rep=validate.Report()
 for f in [validate.check_dependencies,validate.check_task_types,validate.check_layout,validate.check_text_formatting]:f([m],rep)
 return [dataclasses.asdict(x) for x in rep.findings]
clean=run(parsed);assert not clean,clean
def negative(name,change,needle):
 t=copy.deepcopy(parsed);change(t);find=run(t);assert any(needle in f['message'] for f in find),(name,find);return {'name':name,'findings':find}
neg=[negative('missing prerequisite',lambda t:t['quests'][2].update(dependencies=['DEADBEEFDEADBEEF']),'not in this chapter'),negative('overlap',lambda t:t['quests'][2].update(x=t['quests'][1]['x'],y=t['quests'][1]['y']),'same position')]
# Independent source presence gate, detects valid-looking absent advancement (upstream layout checker is not a registry validator).
with zipfile.ZipFile(v) as z:
 assert 'data/minecraft/advancement/husbandry/not_a_real_advancement.json' not in z.namelist()
allids=[parsed['id']]+[x['id'] for x in parsed['quests']]+[t['id'] for x in parsed['quests'] for t in x['tasks']];assert len(set(allids))==len(allids)
# Test exact schema precedent in actual existing FTB files, read-only.
precedents=[]
chapters=base/'TLauncher/game/versions/Kingdoms1211-V11-WorldQA/config/ftbquests/quests/chapters'
for f in chapters.glob('*.snbt'):
 for match in re.finditer(r'advancement\s*:\s*"([^"]+)"',f.read_text(encoding='utf-8-sig',errors='replace')):
  precedents.append(match.group(1))
  if len(precedents)>=5:break
 if len(precedents)>=5:break
result={'questCount':len(quests),'rootCount':sum(not q.get('dependencies') for q in quests),'automaticAdvancementTasks':len(quests),'scope':'actual vanilla advancement JSON definitions, upstream Questbook SNBT writer/parser and four selected checks; no FTB runtime, source availability not event proof','sourceSHA256':sha(v),'chapterSHA256':sha(file),'evidence':evidence,'cleanFindings':clean,'negativeCases':neg,'missingAdvancementRejectedBySourceGate':True,'existingFTBAdvancementFieldSamples':precedents}
write(c/'harbor-quest-results.json',result)
# Offline storyboard with exact topology, no generated images or browser run.
nodes=[]
for i,(k,title,adv,x,y,dep,desc) in enumerate(design):
 nodes.append(f'<article style="grid-column:{1 if x==0 else 2};grid-row:{1+y//3}"><h2>{html.escape(title)}</h2><p>{html.escape(desc)}</p><small>{html.escape("minecraft:"+adv)}</small>{("<p>После: "+html.escape(next(t[1] for t in design if t[0]==dep))+"</p>") if dep else ""}</article>')
(d/'preview.html').write_text('<!doctype html><meta charset="utf-8"><title>Harbor — жизнь у берега</title><style>body{background:#e8e4d7;color:#273d3d;font:16px Georgia,serif;max-width:960px;margin:40px auto;padding:24px}main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}article{padding:18px;border:1px solid #9aab9d;background:#f8f5e9}h2{font-size:20px;margin-top:0}small{overflow-wrap:anywhere;color:#536663} @media(max-width:600px){main{display:block}article{margin:12px 0}}</style><h1>Harbor — жизнь у берега</h1><p>Семь необязательных занятий. Это предварительный просмотр, не интерфейс FTB Quests.</p><main>'+''.join(nodes)+'</main>',encoding='utf8')
print('HARBOR',json.dumps({k:v for k,v in result.items() if k not in ('evidence','negativeCases')},ensure_ascii=True),flush=True)
# Bounded public source retrieval: no execution of newly downloaded sources.
def get(url,cap=3000000):
 req=urllib.request.Request(url,headers={'User-Agent':'MasteryLab/0.19'})
 with urllib.request.urlopen(req,timeout=9) as f:
  b=f.read(cap+1);assert len(b)<=cap;return b
rows=[]
for repo in ['Maddest-Lad/Minecraft-Tools','Boyan253/minemind','Antidqrk/AutoQuestGen','cyork95/arcane-frontiers']:
 row={'repo':repo,'files':[]}
 try:
  url='https://api.github.com/repos/'+repo
  meta=json.loads(get(url));commit=json.loads(get(url+'/commits/'+meta['default_branch']))['sha']
  t=json.loads(get(url+'/git/trees/'+commit+'?recursive=1',6000000))
  row.update(commit=commit,license=(meta.get('license') or {}).get('spdx_id','unknown'),truncated=t.get('truncated'))
  paths=[x['path'] for x in t['tree'] if x['type']=='blob' and x.get('size',999999)<100000]
  selected=[n for n in ['README.md','LICENSE'] if n in paths]
  if repo.startswith('Maddest'):
   selected += [n for n in paths if n.endswith(('minecraft-jar-inspect/SKILL.md','minecraft-log-debug/SKILL.md','inspect_jars.py','parse_log.py'))]
  elif repo.startswith('Boyan'):
   selected += [n for n in paths if n.endswith('.py') and ('quest' in n.lower() or 'planner' in n.lower() or 'verify' in n.lower())][:3]
  elif repo.startswith('Antidqrk'):
   selected += [n for n in paths if n.endswith('.py') and ('progression' in n.lower() or 'campaign' in n.lower() or 'scanner' in n.lower())][:3]
  else:
   selected += [n for n in paths if n.endswith('.snbt') and 'chapters/' in n][:3]
  for n in dict.fromkeys(selected):
   b=get('https://raw.githubusercontent.com/'+repo+'/'+commit+'/'+n,100000)
   f=c/'upstream'/repo.replace('/','--')/n;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
   row['files'].append({'path':n,'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b)})
 except Exception as e:row['error']=str(e)
 rows.append(row);write(c/'external-sources.json',rows)
 print('SOURCE',json.dumps(row,ensure_ascii=True),flush=True)
