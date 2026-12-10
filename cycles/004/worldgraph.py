import pathlib,zipfile,json,re,hashlib,collections
root=pathlib.Path(__file__).parent
game=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game')
mods=game/'versions/Kingdoms1211-V11-WorldQA/mods'
files=[game/'versions/1.21.1/1.21.1.jar',*sorted(mods.glob('*.jar'))]
pattern=re.compile(r'^data/([^/]+)/(worldgen/(?:structure|structure_set|template_pool|processor_list|placed_feature)|structure)/(.+)\.(json|nbt)$')
records=collections.defaultdict(list);edges=[];issues=[];samples=[];inline=0
def ref(s,ns='minecraft'):
    if not isinstance(s,str):return None
    return s if ':' in s else ns+':'+s
def link(source,kind,value):
    global inline
    if isinstance(value,dict):inline+=1;return
    if isinstance(value,str):edges.append({'from':source,'to':kind+'|'+ref(value)})
def element(source,e):
    if not isinstance(e,dict):return
    typ=e.get('element_type','')
    if typ.endswith('list_pool_element'):
        for x in e.get('elements',[]):element(source,x)
    elif typ.endswith('single_pool_element'):
        link(source,'structure',e.get('location'));link(source,'worldgen/processor_list',e.get('processors'))
    elif typ.endswith('feature_pool_element'):link(source,'worldgen/placed_feature',e.get('feature'))
for f in files:
    with zipfile.ZipFile(f) as z:
        for name in z.namelist():
            m=pattern.match(name)
            if not m:continue
            ns,kind,key,ext=m.groups()
            if (kind=='structure')!=(ext=='nbt'):continue
            rid=kind+'|'+ns+':'+key
            try:
                if z.getinfo(name).file_size>16*1024*1024:raise ValueError('size limit')
                raw=z.read(name);records[rid].append({'jar':f.name,'entry':name,'sha256':hashlib.sha256(raw).hexdigest()})
                if ext=='nbt':continue
                doc=json.loads(raw);source=rid+'@'+f.name
                if kind=='worldgen/structure':link(source,'worldgen/template_pool',doc.get('start_pool'))
                elif kind=='worldgen/structure_set':
                    for r in doc.get('structures',[]):link(source,'worldgen/structure',r.get('structure'))
                elif kind=='worldgen/template_pool':
                    link(source,'worldgen/template_pool',doc.get('fallback'))
                    for x in doc.get('elements',[]):
                        if not isinstance(x.get('weight'),int) or not 1<=x['weight']<=150:issues.append({'from':source,'issue':'weight out of 1..150'})
                        element(source,x.get('element'))
            except Exception as e:issues.append({'from':rid+'@'+f.name,'issue':str(e)})
missing=[e for e in edges if e['to'] not in records]
dupes={k:v for k,v in records.items() if len(v)>1}
different=sum(len({r['sha256'] for r in v})>1 for v in dupes.values())
nbt=[(k,v) for k,v in records.items() if k.startswith('structure|')]
# deterministic sample from vanilla + two non-vanilla namespaces; no binary copying
for namespace in ['minecraft','minecolonies','terralith','structory','dungeons_arise']:
    matches=[(k,v) for k,v in nbt if k.startswith('structure|'+namespace+':')]
    if matches:
        k,v=next(((k,v) for k,v in matches if 'village' in k),matches[0]);samples.append({'id':k,**v[0]})
out={'scope':'union of vanilla client + top-level mod resources, not effective pack order; inline pools, aliases, runtime codecs, nested archives and user datapacks not fully modeled','files':len(files),'resources':len(records),'resourceCounts':dict(collections.Counter(k.split('|')[0] for k in records)),'edges':len(edges),'inlineRefs':inline,'missingEdges':missing,'duplicateKeys':len(dupes),'differentBytesDuplicateKeys':different,'duplicates':dupes,'issues':issues,'samples':samples}
(root/'worldgraph.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(json.dumps({k:v for k,v in out.items() if k not in ('duplicates','missingEdges','issues')},indent=2));print('missing edges',len(missing),'issues',len(issues))
