from pathlib import Path
import sys,json,hashlib,shutil,urllib.request,importlib.util,contextlib,io,copy,zipfile,ast,re
c=Path(__file__).parent;r=c.parent.parent
def read(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def write(p,x):Path(p).write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf8')
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def get(u,cap=3000000):
 with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'MasteryLab/0.20'}),timeout=10) as f:
  b=f.read(cap+1);assert len(b)<=cap;return b
old=read(r/'cycles/019/external-sources.json')
mine=next(x for x in old if x['repo']=='Boyan253/minemind')
p=r/'cycles/019/upstream/Boyan253--minemind/tools/build_quest_graph.py'
entry=next(x for x in mine['files'] if x['path']=='tools/build_quest_graph.py');assert sha(p)==entry['sha256']
# Use its actual graph builder and an explicit adapter for the already vetted SNBT parser.
sys.dont_write_bytecode=True
sys.path.insert(0,str(r/'cycles/018/upstream/Zatho-Volkith--ftb-universal-questbook/tools'))
import snbt
if not hasattr(snbt,'load'):snbt.load=lambda p:snbt.loads(Path(p).read_text(encoding='utf8'))
spec=importlib.util.spec_from_file_location('mine_graph',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
d=c/'quest-fixtures';d.mkdir(exist_ok=True);m.QUESTS=d;m.LANG=d/'lang.json';m.OUT=d/'graph.json';write(m.LANG,{})
chapters=d/'chapters';chapters.mkdir(exist_ok=True)
original=r/'cycles/019/harbor-chapter/harbor_life.snbt';q=read(r/'cycles/019/harbor-quest-results.json');assert sha(original)==q['chapterSHA256']
chapter=chapters/'harbor_life.snbt';data=snbt.loads(original.read_text(encoding='utf8'))
def trial(name,obj):
 chapter.write_text(snbt.dumps(obj),encoding='utf8');capture=io.StringIO()
 with contextlib.redirect_stdout(capture):m.main()
 graph=read(m.OUT);write(d/(name+'.json'),graph);return {'name':name,'stats':graph['stats'],'stdout':capture.getvalue()}
out=[]
out.append(trial('positive',data));assert out[-1]['stats']['quests']==7 and not out[-1]['stats']['has_cycle'] and not out[-1]['stats']['dangling_dependencies']
bad=copy.deepcopy(data);bad['quests'][1]['dependencies']=[bad['quests'][2]['id']]
out.append(trial('cycle',bad));assert out[-1]['stats']['has_cycle']
bad=copy.deepcopy(data);bad['quests'][2]['dependencies']=['DEADBEEFDEADBEEF']
out.append(trial('dangling',bad));assert out[-1]['stats']['dangling_dependencies']==['DEADBEEFDEADBEEF']
bad=copy.deepcopy(data);bad['quests'][3]['id']=bad['quests'][0]['id']
out.append(trial('duplicate',bad));assert out[-1]['stats']['quests']==6
chapter.write_bytes(original.read_bytes())
# Graph tool hardcoded Reclamation metadata does not represent Harbor, normalize in our own separate output.
g=read(d/'positive.json');g.update(pack='Harbor candidate',minecraft='1.21.1',modloader='FTB candidate; runtime unverified');write(c/'harbor-graph.json',g)
write(c/'minemind-results.json',{'scope':'actual pinned upstream main graph builder with explicit SNBT adapter and overridden paths; no LLM, game, or agent. Duplicate IDs silently collapse in stats; separate global ID gate required. Upstream metadata hardcoded, own normalized output separate.','sourceSHA256':sha(p),'tests':out})
# AutoQuestGen actual chain function, compare own pack's Farmer Delight with actual JAR recipe resource entries.
aq=next(x for x in old if x['repo']=='Antidqrk/AutoQuestGen');src=r/'cycles/019/upstream/Antidqrk--AutoQuestGen/mod_progression.py';pin=next(x for x in aq['files'] if x['path']=='mod_progression.py');assert sha(src)==pin['sha256']
spec=importlib.util.spec_from_file_location('aq_chain',src);aqm=importlib.util.module_from_spec(spec);spec.loader.exec_module(aqm)
cfg=read(r/'cycles/014/packtest-resolve-config.json');mod=next(x for x in cfg['mods'] if x['name'].startswith('FarmersDelight-'));assert sha(mod['path'])==mod['sha256']
with zipfile.ZipFile(mod['path']) as z:
 recipes=[]
 for n in z.namelist():
  if '/recipe/' in n and n.endswith('.json'):
   try:
    v=json.loads(z.read(n));rr=v.get('result',v.get('results',[]));rr=rr if isinstance(rr,list) else [rr]
    for x in rr:
     item=x if isinstance(x,str) else x.get('id',x.get('item')) if isinstance(x,dict) else None
     if item:recipes.append((item,n))
   except (ValueError,TypeError):pass
rows=[]
for item,title,desc in aqm.chain_for('farmersdelight'):
 ids=item.split('|');matches=[{'id':i,'recipe':n} for i,n in recipes if i in ids]
 rows.append({'candidateIDs':ids,'title':title,'recipeOutputEvidence':matches[:5]})
assert len(rows)==5 and aqm.chain_for('nonexistent_lab_mod')==[]
write(c/'autoquestgen-results.json',{'scope':'actual upstream chain_for, static exact recipe outputs in pinned Farmer Delight Refabricated JAR; no registry or reachability proof, no copied guide text','sourceSHA256':sha(src),'modSHA256':mod['sha256'],'steps':rows})
print('QUEST',json.dumps({'graph':out,'chain':rows},ensure_ascii=True),flush=True)
# New tools targeting actual missing skills; bounded source retrieval, no unknown execution.
sources=[]
for repo,rx in [('headlesshq/headlessmc-skill',r'(^README.md$|^LICENSE$|SKILL\.md$)'),('headlesshq/mc-runtime-test',r'(^README.md$|^LICENSE$|^action\.yml$)'),('west3436/ftbquests-mcp',r'(^README.md$|^LICENSE$|SKILL\.md$|(?:QuestBackend|ServerQuestBackend|FakeQuestBackend|ApiException|BridgeServer).*\.java$)')]:
 row={'repo':repo,'files':[]}
 try:
  url='https://api.github.com/repos/'+repo;meta=json.loads(get(url));commit=json.loads(get(url+'/commits/'+meta['default_branch']))['sha'];tree=json.loads(get(url+'/git/trees/'+commit+'?recursive=1',6000000));row.update(commit=commit,license=(meta.get('license') or {}).get('spdx_id','unknown'))
  paths=[x['path'] for x in tree['tree'] if x['type']=='blob' and x.get('size',999999)<100000 and re.search(rx,x['path'])]
  for n in paths[:7]:
   b=get('https://raw.githubusercontent.com/'+repo+'/'+commit+'/'+n,100000);p=c/'upstream'/repo.replace('/','--')/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b);row['files'].append({'path':n,'sha256':sha(p),'bytes':len(b)})
 except Exception as e:row['error']=str(e)
 sources.append(row);write(c/'external-sources.json',sources);print('SOURCE',json.dumps(row,ensure_ascii=True),flush=True)
