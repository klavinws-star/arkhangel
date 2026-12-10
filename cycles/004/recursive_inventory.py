import pathlib,zipfile,io,json,hashlib,tomllib
root=pathlib.Path(__file__).parent
mods=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA\mods')
selected=json.loads((root.parent/'003/jarjar-real.json').read_text(encoding='utf8'))['selected']
previous=json.loads((root.parent/'002/jar-real.json').read_text(encoding='utf8'))
rows=[]; errors=[]; total=0
def read(z,name,limit):
    info=z.getinfo(name)
    if info.file_size>limit: raise ValueError('size limit: '+name)
    return z.read(info)
def walk(z,identity,sha,depth):
    global total
    total+=1
    if depth>4 or total>2000:raise ValueError('recursion limit')
    names=set(z.namelist()); meta={}; manifest={}
    if 'META-INF/MANIFEST.MF' in names:
        raw=read(z,'META-INF/MANIFEST.MF',1024*1024).decode('utf8','replace').replace('\r\n','\n').replace('\n ','')
        manifest=dict(line.split(': ',1) for line in raw.splitlines() if ': ' in line)
    if 'META-INF/neoforge.mods.toml' in names: meta=tomllib.loads(read(z,'META-INF/neoforge.mods.toml',1024*1024).decode('utf8'))
    mm=meta.get('mods',[])
    for m in mm:
        if m.get('version')=='${file.jarVersion}':m['version']=manifest.get('Implementation-Version','0.0NONE')
    rows.append({'jar':identity,'sha256':sha,'depth':depth,'selected':depth==0 or identity in selected,'mods':mm,'dependencies':meta.get('dependencies',{}),'manifestVersion':manifest.get('Implementation-Version'),'fmlType':manifest.get('FMLModType')})
    if 'META-INF/jarjar/metadata.json' in names:
        jj=json.loads(read(z,'META-INF/jarjar/metadata.json',1024*1024))
        for ent in jj.get('jars',[]):
            child=ent['path']
            try:
                raw=read(z,child,64*1024*1024)
                with zipfile.ZipFile(io.BytesIO(raw)) as nested:walk(nested,identity+'!'+child,hashlib.sha256(raw).hexdigest(),depth+1)
            except Exception as e:errors.append({'jar':identity+'!'+child,'error':str(e)})
hashes={i['jar']:i['sha256'] for i in previous['inventory']}
files=sorted(mods.glob('*.jar'))
same=set(hashes)=={f.name for f in files}
for f in files:
    sha=hashlib.sha256(f.read_bytes()).hexdigest();same &= hashes.get(f.name)==sha
    try:
        with zipfile.ZipFile(f) as z:walk(z,f.name,sha,0)
    except Exception as e:errors.append({'jar':f.name,'error':str(e)})
ids=['sodium','betteradvancedtooltips','foundation','apollib']
candidates={i:[{'jar':r['jar'],'first':r['mods'][0]['modId'],'version':m.get('version'),'sha256':r['sha256']} for r in rows if r['selected'] for m in r['mods'] if m.get('modId')==i] for i in ids}
out={'scope':'recursive metadata; selected paths from cycle003, valid only if inputs identical','sameInputs':same,'top':len(files),'archives':total,'maxDepth':max(r['depth'] for r in rows),'selectedPathsFound':sum(r['depth']>0 and r['selected'] for r in rows),'errors':errors,'candidates':candidates,'rows':rows}
(root/'recursive-inventory.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
print(json.dumps({k:v for k,v in out.items() if k!='rows'},indent=2))
