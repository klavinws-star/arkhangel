import pathlib,json,zipfile,collections,hashlib
root=pathlib.Path(__file__).parent
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA')
vanilla=base.parent/'1.21.1'/'1.21.1.jar'
rows=json.loads((root/'quest-rows.json').read_text(encoding='utf8'))
adv=set();recipes=collections.Counter();loot_eyes=collections.defaultdict(list);errors=[]
def eye_walk(doc,source):
    if isinstance(doc,dict):
        for k,v in doc.items():
            if k=='name' and isinstance(v,str) and v.startswith('endrem:') and 'eye' in v:loot_eyes[v].append(source)
            eye_walk(v,source)
    elif isinstance(doc,list):
        for v in doc:eye_walk(v,source)
def inspect(n,b,source):
    parts=n.split('/')
    if len(parts)<4 or parts[0]!='data' or not n.endswith('.json'):return
    ns,kind=parts[1:3];rid=ns+':'+('/'.join(parts[3:])[:-5])
    if kind=='advancement':adv.add(rid)
    if kind=='recipe':recipes[source]+=1
    if kind=='loot_table' and b'endrem:' in b:
        try:eye_walk(json.loads(b),source+':'+rid)
        except Exception as e:errors.append({'source':source+':'+rid,'error':str(e)})
for f in [vanilla,*sorted((base/'mods').glob('*.jar'))]:
    with zipfile.ZipFile(f) as z:
        for n in z.namelist():
            if n.startswith('data/') and ('/advancement/' in n or '/recipe/' in n or '/loot_table/' in n) and n.endswith('.json') and z.getinfo(n).file_size<2000000:inspect(n,z.read(n),f.name)
for f in (base/'kubejs/data').rglob('*.json'):inspect(str(f.relative_to(base/'kubejs')).replace('\\','/'),f.read_bytes(),'kubejs')
ids={q['id'] for q in rows}
assert len(ids)==len(rows)
missing=[{'quest':q['id'],'dep':d} for q in rows for d in q['deps'] if d not in ids]
def closure(graph,roots=()):
    reach=set(roots)
    while True:
        new=reach|{k for k,v in graph.items() if set(v)<=reach}
        if new==reach:return reach
        reach=new
graph={q['id']:q['deps'] for q in rows}
assert closure({'a':[],'b':['a']})=={'a','b'}
assert closure({'a':['b'],'b':['a']})==set()
assert closure({'a':['absent']})==set()
assert closure({'a':[],'b':['a','missing']})=={'a'}
reach=closure(graph)
missing_adv=[{'quest':q['id'],'advancement':t['advancement']} for q in rows for t in q['tasks'] if t['type']=='advancement' and t['advancement'] not in adv]
locks={}
for f in (base/'config/reskillable').glob('*locks.json'):
    d=json.loads(f.read_text(encoding='utf-8-sig'));locks[f.name]=d
locked={k for d in locks.values() for v in d.values() if isinstance(v,dict) for k in v}
item_overlap=[{'quest':q['id'],'item':t['item']} for q in rows for t in q['tasks'] if t['type']=='item' and t['item'] in locked]
out={'scope':'FTB native SNBT parsed quest graph, default ALL dependency assumption; tasks assumed satisfiable for structural closure; raw top-level resource candidates not effective registry or loot odds','quests':len(rows),'tasks':sum(len(q['tasks']) for q in rows),'chapters':len({q['chapter'] for q in rows}),'rootQuests':sum(not q['deps'] for q in rows),'dependencies':sum(len(q['deps']) for q in rows),'missingDependencies':missing,'structurallyReachable':len(reach),'unreachable':sorted(ids-reach),'advancementIds':len(adv),'missingAdvancementCandidates':missing_adv,'recipeFiles':sum(recipes.values()),'recipeFilesBySource':dict(recipes),'eyeLootCandidates':dict(loot_eyes),'lockCounts':{k:sum(len(v) for v in d.values() if isinstance(v,dict)) for k,d in locks.items()},'questItemLockOverlap':item_overlap,'lootParseErrors':errors,'assertions':5}
(root/'progression-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
print(json.dumps({k:v for k,v in out.items() if k not in ('recipeFilesBySource','eyeLootCandidates','questItemLockOverlap','lootParseErrors')},indent=2));print('eye loot candidate IDs',len(loot_eyes),'quest lock overlap',len(item_overlap))
