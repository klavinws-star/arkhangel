import pathlib,zipfile,json,collections,re,hashlib
root=pathlib.Path(__file__).parent
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA\mods')
old=json.loads((root.parent/'004/worldgraph.json').read_text(encoding='utf8'));r=json.loads((root/'resource-review.json').read_text(encoding='utf8'));p=json.loads((root/'parser-results.json').read_text(encoding='utf8'))
weights=[]
for issue in old['issues']:
    if issue['issue']!='weight out of 1..150':continue
    key,jar=issue['from'].rsplit('@',1);kind,id=key.split('|');ns,name=id.split(':',1)
    with zipfile.ZipFile(base/jar) as z:doc=json.loads(z.read('data/'+ns+'/'+kind+'/'+name+'.json'))
    bad=[{'index':i,'weight':x.get('weight')} for i,x in enumerate(doc['elements']) if not isinstance(x.get('weight'),int) or not 1<=x['weight']<=150]
    if not any(x['source']==issue['from'] for x in weights):weights.append({'source':issue['from'],'invalid':bad})
aliases=[]
def bind(v,source):
    for x in v:
        t=x.get('type','').split(':')[-1]
        if t=='random_group':
            for g in x.get('groups',[]):bind(g.get('data',[]),source)
        elif t=='direct':aliases.append({'source':source,'alias':x.get('alias'),'target':x.get('target'),'type':t})
        elif t=='random':
            for e in x.get('targets',[]):aliases.append({'source':source,'alias':x.get('alias'),'target':e.get('data'),'type':t})
for a in r['aliasDefinitions']:bind(a['value'],a['source'])
aliasmap=collections.defaultdict(list)
for a in aliases:aliasmap[a['alias']].append(a)
review=[]
for e in r['missingReview']:
    kind,target=e['to'].split('|',1)
    review.append({**e,'possibleAliasBindings':aliasmap.get(target,[]) if kind=='worldgen/template_pool' else [],'sourceMod':e['from'].rsplit('@',1)[-1]})
bykind=collections.Counter(e['to'].split('|')[0] for e in review);byjar=collections.Counter(e['sourceMod'] for e in review)
out={'missingCount':len(review),'byKind':dict(bykind),'bySourceJar':dict(byjar),'aliasBindings':aliases,'possibleAliasEdges':sum(bool(x['possibleAliasBindings']) for x in review),'missing':review,'parser':p['results'],'weightFindings':weights,'weightCount':sum(len(w['invalid']) for w in weights),'scope':'alias bindings are context-dependent possible targets, not global substitutions. All missing still candidate-union absent. GsonHelper lenient accepted syntax only; actual RegistryDataLoader calls JsonParser.parseReader then codec.'}
(root/'classified-findings.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
print(json.dumps({k:v for k,v in out.items() if k not in ('missing','parser','aliasBindings')},indent=2));print('alias binding candidates',len(aliases))
