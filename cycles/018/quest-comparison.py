from pathlib import Path
import sys,types,importlib.util,urllib.request,json,hashlib,copy,zipfile,dataclasses
r=Path(__file__).parent
records=json.loads((r/'external-sources.json').read_text(encoding='utf8'))
u=r/'upstream/Zatho-Volkith--ftb-universal-questbook/tools'
row=next(x for x in records if x['repo']=='Zatho-Volkith/ftb-universal-questbook')
url='https://raw.githubusercontent.com/'+row['repo']+'/'+row['commit']+'/tools/compose.py'
with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'MasteryLab/0.18'}),timeout=10) as f:b=f.read(200001)
assert len(b)<=200000
(u/'compose.py').write_bytes(b);row['files'].append(dict(path='tools/compose.py',sha256=hashlib.sha256(b).hexdigest(),bytes=len(b)))
(r/'external-sources.json').write_text(json.dumps(records,indent=2),encoding='utf8')
sys.dont_write_bytecode=True
sys.path.insert(0,str(u))
import qid,snbt,validate
# Original own chapter, no external quest copied. Exact upstream qid/SNBT/validator.
vroot=r/'quest-fixtures';vroot.mkdir(exist_ok=True)
validate.REPO_ROOT=r
ids=[qid.qid(0x71,1,'quest',owner=i) for i in range(1,4)]
tasks=[qid.qid(0x71,1,'task',owner=i,index=1) for i in range(1,4)]
assert len(set(ids+tasks))==6
assert all(0<qid.to_long(i)<2**63 for i in ids+tasks)
assert qid.qid(0x71,1,'quest',owner=1)==ids[0]
q=[dict(id=ids[0],title='A Place to Return',x=snbt.d(0),y=snbt.d(0),tasks=[dict(id=tasks[0],type='item',item=dict(id='minecraft:crafting_table'))]),dict(id=ids[1],title='Warm Hearth',x=snbt.d(3),y=snbt.d(-2),dependencies=[ids[0]],tasks=[dict(id=tasks[1],type='item',item=dict(id='minecraft:campfire'))]),dict(id=ids[2],title='A Meal to Share',x=snbt.d(3),y=snbt.d(2),dependencies=[ids[0]],tasks=[dict(id=tasks[2],type='item',item=dict(id='minecraft:bread'))])]
tree=dict(id=qid.qid(0x71,1,'chapter'),filename='harbor_test',title='Harbor: homecoming',quests=q)
path=vroot/'harbor_test.snbt';path.write_text(snbt.dumps(tree),encoding='utf8')
parsed=snbt.loads(path.read_text(encoding='utf8'));assert parsed['quests'][1]['dependencies']==[ids[0]]
def run(tree):
 m=validate.LoadedModule(0x71,'harbor-fixture',{},vroot,chapters={path:tree})
 rep=validate.Report()
 validate.check_dependencies([m],rep);validate.check_task_types([m],rep);validate.check_layout([m],rep);validate.check_text_formatting([m],rep)
 return [dataclasses.asdict(f) for f in rep.findings]
clean=run(parsed);assert not clean,clean
def negative(name,mutate,expected):
 a=copy.deepcopy(parsed);mutate(a);find=run(a);assert any(expected in x['message'] for x in find),(name,find)
 return dict(name=name,findings=find)
bad=[negative('missing_dependency',lambda a:a['quests'][1].update(dependencies=['DEADBEEFDEADBEEF']),'not in this chapter'),negative('overlap',lambda a:a['quests'][2].update(x=a['quests'][1]['x'],y=a['quests'][1]['y']),'same position'),negative('unsupported_stage',lambda a:a['quests'][0]['tasks'][0].update(type='stage'),'not usable here'),negative('invalid_ampersand',lambda a:a['quests'][0].update(title='Home & Hearth'),"followed by whitespace")]
# QuestGen's actual name filter on controlled explicit evidence, no pickle loading.
qdir=r/'upstream/Mysticpasta1--QuestGen/questgen'
sys.modules['config']=types.SimpleNamespace(pack=lambda:types.SimpleNamespace(skip_items=[]))
spec=importlib.util.spec_from_file_location('questgen_names',qdir/'names.py');names=importlib.util.module_from_spec(spec);spec.loader.exec_module(names)
names._skips=lambda:()
names._ev={'result':{'lab:test_sword'},'loot':set(),'advance':set()}
cases={'lab:debug_card':False,'lab:test_sword':True,'lab:blood_test_tube':True,'lab:ordinary_nonexistent_item':True}
qrows=[]
for item,expected in cases.items():
 actual=names.obtainable(item);assert actual==expected
 qrows.append(dict(item=item,accepted=actual))
assert names.is_name('Warm Hearth') and not names.is_name('Tool %s')
out={'scope':'actual upstream qid, SNBT and selected validator functions on own chapter; QuestGen actual obtainable/name functions with explicitly synthetic evidence and no pickle; no runtime/whole-library suite','cleanFindings':clean,'negativeCases':bad,'ids':ids+tasks,'questGenCases':qrows,'importantLimit':'ordinary nonexistent ID passes name-based obtainable filter alone; must separately establish registry and reachability','chapterSHA256':hashlib.sha256(path.read_bytes()).hexdigest()}
(r/'quest-comparison.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps(out,ensure_ascii=True))
