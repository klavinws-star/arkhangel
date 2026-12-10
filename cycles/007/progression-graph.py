import json,pathlib,zipfile,collections,hashlib
root=pathlib.Path(__file__).parent
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA')
# Each rule is AND of requirement groups; each group is OR. Separate alternative rules per output.
def closure(rules,seeds):
    reached=set(seeds)
    while True:
        new=reached|{r['out'] for r in rules if all(any(v in reached for v in group) for group in r['groups'])}
        if new==reached:return reached
        reached=new
def rule(out,*groups):return {'out':out,'groups':[list(g) for g in groups]}
assert closure([rule('a',['x','y'],['z'])],['y','z'])=={'a','y','z'}
assert 'a' not in closure([rule('a',['x','y'],['z'])],['y'])
assert 'a' in closure([rule('a',['x']),rule('a',['y'])],['y'])
assert closure([rule('a',['b']),rule('b',['a'])],[])==set()
assert closure([rule('a',['b']),rule('b',['a'])],['a'])=={'a','b'}
assert 'eye' not in closure([rule('eye',['dimension:end'])],['dimension:overworld'])
docs=collections.defaultdict(list);errors=[];skipped=collections.Counter()
def add(n,raw,source):
    parts=n.split('/')
    if len(parts)<4 or parts[0]!='data' or not n.endswith('.json'):return
    ns,kind=parts[1:3]
    if kind=='recipe':key=('recipe',ns+':'+('/'.join(parts[3:])[:-5]))
    elif kind=='tags' and parts[3]=='item':key=('tag',ns+':'+('/'.join(parts[4:])[:-5]))
    else:return
    try:docs[key].append((source,json.loads(raw)))
    except Exception:errors.append([source,n])
for f in [base.parent/'1.21.1'/'1.21.1.jar',*sorted((base/'mods').glob('*.jar'))]:
    with zipfile.ZipFile(f) as z:
        for n in z.namelist():
            if n.startswith('data/') and ('/recipe/' in n or '/tags/item/' in n) and n.endswith('.json') and z.getinfo(n).file_size<1000000:add(n,z.read(n),f.name)
for f in (base/'kubejs/data').rglob('*.json'):add(str(f.relative_to(base/'kubejs')).replace('\\','/'),f.read_bytes(),'kubejs')
rules=[]
def ingredient(x):
    if isinstance(x,list):return [v for i in x for v in ingredient(i)]
    if not isinstance(x,dict):return []
    if 'item' in x:return ['item:'+x['item']] if isinstance(x['item'],str) else []
    if 'tag' in x:return ['tag:'+x['tag']] if isinstance(x['tag'],str) else []
    return []
for (kind,key),variants in docs.items():
    # Reject collisions and conditions instead of pretending alphabetical order is effective.
    if len(variants)!=1:skipped[kind+'_collision']+=1;continue
    source,d=variants[0]
    if not isinstance(d,dict):skipped['invalid']+=1;continue
    if 'neoforge:conditions' in d or 'forge:conditions' in d:skipped['conditional']+=1;continue
    if kind=='tag':
        for v in d.get('values',[]):
            if isinstance(v,dict):v=v.get('id')
            if isinstance(v,str):rules.append(rule('tag:'+key,[('tag:'+v[1:]) if v.startswith('#') else ('item:'+v)]))
        continue
    typ=d.get('type','')
    res=d.get('result',{});out=res if isinstance(res,str) else res.get('id',res.get('item')) if isinstance(res,dict) else None
    if not isinstance(out,str):skipped['unknown_result']+=1;continue
    if typ=='minecraft:crafting_shaped':
        keys=d.get('key',{});groups=[ingredient(keys.get(c)) for c in set(''.join(d.get('pattern',[])))-{' '}]
    elif typ=='minecraft:crafting_shapeless':groups=[ingredient(x) for x in d.get('ingredients',[])]
    elif typ in ('minecraft:smelting','minecraft:blasting','minecraft:smoking','minecraft:campfire_cooking','minecraft:stonecutting'):groups=[ingredient(d.get('ingredient')),['station:'+typ.split(':')[1]]]
    else:skipped['unsupported_type']+=1;continue
    if not groups or any(not g for g in groups):skipped['unsupported_ingredient']+=1;continue
    if typ.startswith('minecraft:crafting'):groups.append(['station:crafting'])
    rules.append(rule('item:'+out,*groups))
# conservative structural scenario: documented eye sources are capabilities, not claimed accessible
qa=json.loads((root.parent/'006/existing-qa-comparison.json').read_text(encoding='utf8'))['eyeSourceReport']['rows']
eye_rules=[]
for x in qa:
    dims=x['dimensions'];dim=['dimension:overworld']
    if 'Nether' in dims:dim=['dimension:nether']
    if 'Overworld + Nether' in dims:dim=['dimension:overworld','dimension:nether']
    eye_rules.append(rule('item:'+x['eye_id'],*[ [d] for d in dim],['source:'+x['eye_id']]))
# explicit scenario assumes every statically documented source can be achieved; not runtime evidence
seed=['dimension:overworld','dimension:nether'];potential=closure(eye_rules,seed+['source:'+x['eye_id'] for x in qa])
strict=closure(eye_rules,seed)
assert sum(x.startswith('item:endrem:') for x in strict)==0
assert sum(x.startswith('item:endrem:') for x in potential)==16
out={'scope':'candidate unambiguous raw recipe/tag subset; conditions, collisions, dynamic changes and custom types excluded. Boolean reachability not quantities or XP. Eye source scenario conditional on unverified capabilities.','recipeKeys':sum(k[0]=='recipe' for k in docs),'tagKeys':sum(k[0]=='tag' for k in docs),'rules':len(rules),'skipped':dict(skipped),'parseErrors':errors,'eyeConditionalCount':16,'eyeRuntimeProvenCount':0,'eyeStrictCount':0,'eyeRules':eye_rules,'assertions':8}
(root/'progression-graph.json').write_text(json.dumps(out,indent=2),encoding='utf8')
(root/'candidate-rules.json').write_text(json.dumps(rules,ensure_ascii=False),encoding='utf8')
print(json.dumps({k:v for k,v in out.items() if k not in ('eyeRules','parseErrors')},indent=2))
