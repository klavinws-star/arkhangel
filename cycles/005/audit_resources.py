import pathlib,zipfile,io,json,hashlib,collections,re
root=pathlib.Path(__file__).parent
game=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game')
mods=game/'versions/Kingdoms1211-V11-WorldQA/mods'
old=json.loads((root.parent/'004/worldgraph.json').read_text(encoding='utf8'))
inv=json.loads((root.parent/'004/recursive-inventory.json').read_text(encoding='utf8'))
records=collections.defaultdict(list); docs={}; selected=[]; errors=[]
pat=re.compile(r'^data/([^/]+)/(worldgen/(?:structure|structure_set|template_pool|processor_list|placed_feature)|structure)/(.+)\.(json|nbt)$')
def scan(z,ident):
    for n in z.namelist():
        m=pat.match(n)
        if not m:continue
        ns,kind,key,ext=m.groups()
        if (kind=='structure')!=(ext=='nbt'):continue
        if z.getinfo(n).file_size>16*1024*1024:errors.append([ident,n,'limit']);continue
        raw=z.read(n);rid=kind+'|'+ns+':'+key
        records[rid].append({'jar':ident,'entry':n,'sha256':hashlib.sha256(raw).hexdigest()})
        if ext=='json':
            try:docs[(rid,ident)]=json.loads(raw)
            except ValueError:pass
def extract(ident):
    parts=ident.split('!'); raw=(mods/parts[0]).read_bytes()
    for part in parts[1:]:
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            if z.getinfo(part).file_size>64*1024*1024:raise ValueError('limit')
            raw=z.read(part)
    return raw
for f in [game/'versions/1.21.1/1.21.1.jar',*sorted(mods.glob('*.jar'))]:
    if f.parent==mods:
        r=next((x for x in inv['rows'] if x['jar']==f.name),None)
        assert r and hashlib.sha256(f.read_bytes()).hexdigest()==r['sha256'],f
    with zipfile.ZipFile(f) as z:scan(z,f.name)
for r in inv['rows']:
    if r['depth'] and r['selected']:
        raw=extract(r['jar']);assert hashlib.sha256(raw).hexdigest()==r['sha256']
        with zipfile.ZipFile(io.BytesIO(raw)) as z:scan(z,r['jar'])
        selected.append(r['jar'])
def norm(x):return x if ':' in x else 'minecraft:'+x
aliases=[]; inline=[]
def walk(x,source):
    if isinstance(x,dict):
        if 'pool_aliases' in x:aliases.append({'source':source,'value':x['pool_aliases']})
        for k,v in x.items():
            if k in ('start_pool','fallback','processors','feature') and isinstance(v,dict):inline.append({'source':source,'field':k})
            walk(v,source)
    elif isinstance(x,list):
        for v in x:walk(v,source)
for (rid,ident),doc in docs.items():walk(doc,rid+'@'+ident)
missing=[]
for edge in old['missingEdges']:
    src,jar=edge['from'].rsplit('@',1);target=edge['to'];variants=records.get(src,[])
    missing.append({**edge,'classification':'found_in_expanded_union' if target in records else 'source_has_overrides_unresolved' if len(variants)>1 else 'absent_in_expanded_union','targetCandidates':records.get(target,[]),'sourceVariants':len(variants)})
dupes=[{'id':k,'candidates':records.get(k,[]),'classification':'different_content_priority_unknown'} for k in old['duplicates']]
# real persisted datapack selection via later NbtIo probe; no assumed priority
out={'scope':'candidate union including all previously selected JarJar paths, not final dedup or effective order','selectedNested':len(selected),'keys':len(records),'missingReview':missing,'duplicateReview':dupes,'aliasDefinitions':aliases,'inlineReferences':inline,'errors':errors}
(root/'resource-review.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
print(json.dumps({'keys':len(records),'selectedNested':len(selected),'missing':dict(collections.Counter(r['classification'] for r in missing)),'duplicates':len(dupes),'aliasDefinitions':len(aliases),'inline':len(inline),'errors':errors}))
