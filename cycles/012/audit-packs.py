import pathlib,zipfile,json,hashlib,collections,tomllib
r=pathlib.Path(__file__).parent
rows=json.loads((r/'pack-artifacts.json').read_text(encoding='utf8'))
assert len(rows)==14 and all(x['status']=='verified' for x in rows)
report=[]
for name,mc in [('harbor','1.21.1'),('workshop','1.20.1')]:
    d=r/'experiments'/name
    lock=json.loads((d/'pakku-lock.json').read_text(encoding='utf8'))
    f=next((d/'build/modrinth').glob('*.mrpack'))
    with zipfile.ZipFile(f) as z:
        assert z.testzip() is None
        index=json.loads(z.read('modrinth.index.json'))
        assert index['dependencies']['minecraft']==mc and index['dependencies']['fabric-loader']==lock['loaders']['fabric']
        assert len(index['files'])==len(lock['projects'])
        assert 'overrides/lab-content/'+name+'-milestones.zip' in z.namelist() or 'client-overrides/lab-content/'+name+'-milestones.zip' in z.namelist()
        assert len({x['path'] for x in index['files']})==len(index['files'])
    files={x['hashes']['sha512']:x for x in index['files']}
    providers=collections.defaultdict(list);mods=[];edges=[];issues=[]
    for row in [x for x in rows if x['pack']==name]:
        p=pathlib.Path(row['path']);b=p.read_bytes()
        assert hashlib.sha512(b).hexdigest()==row['sha512']
        assert row['sha512'] in files and files[row['sha512']]['hashes']['sha1']==row['sha1']
        with zipfile.ZipFile(p) as z:
            meta=json.loads(z.read('fabric.mod.json'))
            provides=[meta['id'],*meta.get('provides',[])]
            nested=[]
            for j in meta.get('jars',[]):
                import io
                with zipfile.ZipFile(io.BytesIO(z.read(j['file']))) as zz:
                    if 'fabric.mod.json' in zz.namelist():
                        m=json.loads(zz.read('fabric.mod.json'));nested.append({'id':m['id'],'version':m['version'],'provides':m.get('provides',[]),'depends':m.get('depends',{})})
            for id in provides:providers[id].append({'version':meta['version'],'source':row['slug']})
            for m in nested:
                for id in [m['id'],*m['provides']]:providers[id].append({'version':m['version'],'source':row['slug']+'!nested'})
            mods.append({'slug':row['slug'],'jar':row['file'],'id':meta['id'],'version':meta['version'],'environment':meta.get('environment','*'),'depends':meta.get('depends',{}),'breaks':meta.get('breaks',{}),'conflicts':meta.get('conflicts',{}),'nested':nested,'file':str(p)})
    for k,v in {'minecraft':mc,'fabricloader':lock['loaders']['fabric'],'java':'21'}.items():providers[k].append({'version':v,'source':'target'})
    for m in mods:
        for x in [m,*m['nested']]:
            for typ in ['depends','breaks','conflicts']:
                for dep,pred in x.get(typ,{}).items():
                    edges.append({'mod':x['id'],'kind':typ,'dependency':dep,'predicate':pred,'providers':providers.get(dep,[])})
                    if typ=='depends' and dep not in providers:issues.append({'mod':x['id'],'missing':dep,'predicate':pred})
    report.append({'pack':name,'mrpack':str(f),'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'files':len(index['files']),'mods':mods,'edges':edges,'missingCandidates':issues,'scope':'top-level plus one declared nested level; not actual Fabric resolution; version predicates not yet evaluated'})
# verify external packwiz index and exact metadata hashes
fo=r/'upstream/Fabulously-Optimized--fabulously-optimized/Packwiz/1.21.1'
pack=tomllib.loads((fo/'pack.toml').read_text(encoding='utf8'));ind=(fo/'index.toml').read_bytes()
assert hashlib.sha256(ind).hexdigest()==pack['index']['hash']
idx=tomllib.loads(ind.decode());checked=[]
for p in (fo/'mods').glob('*.pw.toml'):
    e=next(x for x in idx['files'] if x['file']=='mods/'+p.name);assert hashlib.sha256(p.read_bytes()).hexdigest()==e['hash'];checked.append(p.name)
tfg=json.loads((r/'upstream/TerraFirmaGreg-Team--Modpack-Modern/pakku-lock.json').read_text(encoding='utf8'))
assert len(tfg['projects'])==286
out={'packs':report,'externalPackwiz':{'version':pack['version'],'indexEntries':len(idx['files']),'verifiedMetafiles':checked},'externalPakku':{'projects':len(tfg['projects']),'sides':dict(collections.Counter(x.get('side','unspecified') for x in tfg['projects']))}}
(r/'pack-audit.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(json.dumps({'packs':[{'pack':x['pack'],'files':x['files'],'edges':len(x['edges']),'missing':x['missingCandidates'],'sha256':x['sha256']} for x in report],'externalPackwiz':out['externalPackwiz'],'externalPakku':out['externalPakku']},indent=2))
