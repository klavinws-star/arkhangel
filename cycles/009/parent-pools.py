import pathlib,json,zipfile,collections,sys,importlib.util,functools,hashlib
root=pathlib.Path(__file__).parent;sys.path.insert(0,str(root.parent.parent/'skill/scripts'))
import geometry
s=importlib.util.spec_from_file_location('occ',root.parent.parent/'skill/scripts/occupied-geometry.py');occ=importlib.util.module_from_spec(s);s.loader.exec_module(occ)
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA')
rows=json.loads((root.parent/'007/connector-results.json').read_text(encoding='utf8'));inv=json.loads((root/'occupied-inventory.json').read_text(encoding='utf8'))
def ident(x):return x if ':' in x else 'minecraft:'+x
def poolpath(x):
    ns,k=ident(x).split(':',1);return 'data/'+ns+'/worldgen/template_pool/'+k+'.json'
wanted={poolpath(c['pool']) for x in rows for c in x['connectors'] if c['pool'] and ident(c['pool'])!='minecraft:empty'}
providers=collections.defaultdict(list);issues=[]
for f in [base.parent/'1.21.1/1.21.1.jar',*sorted((base/'mods').glob('*.jar'))]:
    with zipfile.ZipFile(f) as z:
        for n in wanted.intersection(z.namelist()):
            if z.getinfo(n).file_size>1000000:continue
            raw=z.read(n)
            try:providers[n].append((f.name,json.loads(raw),hashlib.sha256(raw).hexdigest()))
            except ValueError:issues.append([f.name,n,'syntax'])
byid=collections.defaultdict(list)
for i,x in enumerate(rows):
    a=x['entry'].split('/');byid[a[1]+':'+('/'.join(a[3:])[:-4])].append(i)
def children(d):
    # deliberately only direct single elements, no list/inline/custom processors or alias/fallback expansion
    return [ident(e['element']['location']) for e in d.get('elements',[]) if isinstance(e.get('element'),dict) and e['element'].get('element_type') in ('minecraft:single_pool_element','minecraft:legacy_single_pool_element') and isinstance(e['element'].get('location'),str)]
@functools.lru_cache(maxsize=6)
def load(i):return json.loads((root/'occupied-cells'/inv[i]['file']).read_text(encoding='utf8'))
@functools.lru_cache(maxsize=12)
def cells(i,r):return occ.transformed(load(i),r,False)
tests=[];counts=collections.Counter()
for i,x in enumerate(rows):
    for p in x['connectors']:
        if not p['pool'] or ident(p['pool'])=='minecraft:empty':continue
        n=poolpath(p['pool']);docs=providers[n]
        if len(docs)!=1:counts['missing_or_ambiguous_pool']+=1;continue
        f,d,h=docs[0]
        if 'neoforge:conditions' in d or 'forge:conditions' in d:counts['conditional_pool']+=1;continue
        cs={j for id in children(d) for j in byid.get(id,[]) if len(byid[id])==1}
        if not cs:counts['no_sampled_direct_child']+=1;continue
        counts['sampled_parent_connectors']+=1
        for j in sorted(cs):
            for r in range(4):
                child=geometry.transform(rows[j],r)
                for c in child['connectors']:
                    if not geometry.can_attach(p,c):continue
                    offset=geometry.placement(p,c)
                    a=cells(i,0)[p['palette']];b=cells(j,r)[c['palette']]
                    overlap=occ.overlap(a,b,offset)
                    tests.append({'parent':i,'child':j,'pool':n,'poolJar':f,'poolSHA256':h,'rotation':r*90,'parentPos':p['pos'],'childPos':c['pos'],'offset':offset,'occupiedOverlap':overlap})
assert all(x['occupiedOverlap']>=0 for x in tests)
out={'assertions':1,'wantedPools':len(wanted),'uniqueParsedPools':sum(len(v)==1 for v in providers.values()),'issues':issues,'counts':dict(counts),'placementCandidates':len(tests),'overlapping':sum(x['occupiedOverlap']>0 for x in tests),'rows':tests,'scope':'static direct single elements in unique top-level raw pool candidates; sampled children only, no fallback/aliases/list/processor/effective registry, overlap nonair voxel proxy, not game collision'}
(root/'parent-pool-results.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps({k:v for k,v in out.items() if k!='rows'}))
