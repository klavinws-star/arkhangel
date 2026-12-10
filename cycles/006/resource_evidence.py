import pathlib,json,zipfile,hashlib,collections,gzip,re
root=pathlib.Path(__file__).parent
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA')
qa=pathlib.Path(r'D:\MinecraftColony_1211\development\Kingdoms-Git\v11\rc5_qa_20261209_234358')
old=json.loads((root.parent/'005/classified-findings.json').read_text(encoding='utf8'))
rows=[]; logs=[]
for f in sorted((base/'logs').glob('*')):
    if not f.is_file() or not (f.name.endswith('.log') or f.name.endswith('.log.gz')):continue
    raw=f.read_bytes();data=gzip.decompress(raw) if f.suffix=='.gz' else raw
    lines=data.decode('utf8','replace').splitlines()
    hit=[l for l in lines if 'Mixing IncreaseStructureWeightLimitMixinNeoForge' in l or 'IncreaseStructureWeightLimitMixinNeoForge' in l and ('WARN' in l or 'ERROR' in l or 'higher' in l)]
    failures=[l for l in lines if 'Failed to load structure' in l or 'Missing structure template' in l or 'Empty or non-existent pool' in l]
    if hit or failures:logs.append({'file':f.name,'sha256':hashlib.sha256(raw).hexdigest(),'mixin':hit,'structureWarnings':failures[:100],'warningCount':len(failures)})
for f in sorted(qa.glob('gameplay_*/actual_generated_structures.json')):
    raw=f.read_bytes();d=json.loads(raw);starts=d.get('validStarts',[])
    rows.append({'source':str(f.relative_to(qa)),'sha256':hashlib.sha256(raw).hexdigest(),'status':d.get('status'),'starts':len(starts),'fullStarts':sum(bool(x.get('full')) for x in starts),'byId':dict(collections.Counter(x.get('id') for x in starts)),'fullById':dict(collections.Counter(x.get('id') for x in starts if x.get('full')))})
# enumerate pack filters, conditions, embedded pack roots, including KubeJS loose files
filters=[];conditional=[];packroots=[];loose=[]
for f in sorted((base/'mods').glob('*.jar')):
    with zipfile.ZipFile(f) as z:
        for n in z.namelist():
            if n.endswith('pack.mcmeta'):
                try:
                    d=json.loads(z.read(n));packroots.append({'jar':f.name,'entry':n,'filter':d.get('filter'),'overlays':d.get('overlays')})
                    if d.get('filter'):filters.append({'jar':f.name,'entry':n,'filter':d['filter']})
                except Exception:pass
            if '/worldgen/' in n and n.endswith('.json') and z.getinfo(n).file_size<1000000:
                b=z.read(n)
                if b'neoforge:conditions' in b or b'forge:conditions' in b:conditional.append({'jar':f.name,'entry':n})
for f in (base/'kubejs/data').rglob('*'):
    if f.is_file() and ('worldgen' in f.parts or 'structure' in f.parts):loose.append({'path':str(f.relative_to(base)).replace('\\','/'),'sha256':hashlib.sha256(f.read_bytes()).hexdigest()})
# find actual target IDs across all archive paths (including non-standard roots)
targets={e['to'].split('|',1)[1] for e in old['missing']}
wanted={('data/'+t.split(':',1)[0]+'/structure/'+t.split(':',1)[1]+'.nbt'):t for t in targets}
found=collections.defaultdict(list)
for f in sorted((base/'mods').glob('*.jar')):
    with zipfile.ZipFile(f) as z:
        for n in z.namelist():
            pos=n.find('data/')
            if pos>=0 and n[pos:] in wanted:found[wanted[n[pos:]]].append({'jar':f.name,'entry':n})
for n,t in wanted.items():
    f=base/'kubejs'/n
    if f.is_file():found[t].append({'jar':'kubejs loose','entry':n})
out={'scope':'historical log and saved chunk report evidence; current top-level archives and loose KubeJS, not full runtime stack or visual inspection','logs':logs,'savedChunkReports':rows,'packRoots':packroots,'filters':filters,'conditionalWorldgen':conditional,'looseWorldgen':loose,'missingTargetMatches':dict(found),'uniqueMissingTargets':len(targets)}
(root/'resource-evidence.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
print(json.dumps({'logs':len(logs),'mixingLines':sum(sum('Mixing Increase' in l for l in x['mixin']) for x in logs),'warnings':sum(x['warningCount'] for x in logs),'reports':[{k:v for k,v in x.items() if k not in ('byId','fullById')} for x in rows],'packRoots':len(packroots),'filters':len(filters),'conditional':len(conditional),'loose':len(loose),'uniqueMissingTargets':len(targets),'found':dict(found)},ensure_ascii=False))
