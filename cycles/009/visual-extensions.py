import pathlib,zipfile,json,collections,struct,zlib,hashlib,tomllib
root=pathlib.Path(__file__).parent
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA')
def pngcheck(b):
    if b[:8]!=b'\x89PNG\r\n\x1a\n':raise ValueError('signature')
    off=8;size=None;end=False;idat=False
    while off+12<=len(b):
        n=struct.unpack_from('>I',b,off)[0];k=b[off+4:off+8];last=off+12+n
        if last>len(b):raise ValueError('truncated chunk')
        d=b[off+8:last-4]
        if zlib.crc32(k+d)&0xffffffff!=struct.unpack_from('>I',b,last-4)[0]:raise ValueError('CRC')
        if off==8:
            if k!=b'IHDR' or n!=13:raise ValueError('IHDR')
            size=list(struct.unpack_from('>II',d))
            if min(size)<=0:raise ValueError('size')
        if k==b'IDAT':idat=True
        if k==b'IEND':
            if n or last!=len(b):raise ValueError('IEND')
            end=True;break
        off=last
    if not end or not idat:raise ValueError('incomplete')
    return size
def faces(folder):
    result=[]
    for i in range(6):
        f=folder/f'panorama_{i}.png'
        if not f.is_file():raise ValueError('missing face '+str(i))
        b=f.read_bytes();s=pngcheck(b);result.append({'name':f.name,'dimensions':s,'sha256':hashlib.sha256(b).hexdigest()})
    if any(x['dimensions']!=result[0]['dimensions'] or x['dimensions'][0]!=x['dimensions'][1] for x in result):raise ValueError('unequal or nonsquare faces')
    return result
p=base/'resourcepacks/Kingdoms-Panorama-QA/assets/minecraft/textures/gui/title/background'
pan=faces(p);assert len(pan)==6
assert all(x['dimensions'][0]==x['dimensions'][1] for x in pan)
try:pngcheck(b'bad')
except ValueError:pass
else:raise AssertionError('bad signature')
b=(p/'panorama_0.png').read_bytes()
try:pngcheck(b[:-3])
except ValueError:pass
else:raise AssertionError('truncated')
try:pngcheck(b[:40]+bytes([b[40]^1])+b[41:])
except ValueError:pass
else:raise AssertionError('CRC')
packs=[];issues=[]
for f in sorted((base/'resourcepacks').iterdir()):
    if f.is_dir():
        paths={x.relative_to(f).as_posix():x for x in f.rglob('*') if x.is_file()}
        names=paths.keys();read=lambda n:paths[n].read_bytes()
        z=None
    elif f.suffix=='.zip':
        z=zipfile.ZipFile(f);names=z.namelist();read=z.read
    else:continue
    try:
        counts=collections.Counter()
        for n in names:
            if '/optifine/cem/' in n and n.endswith(('.jem','.jpm')):
                counts[n.rsplit('.',1)[-1]]+=1
                try:
                    v=json.loads(read(n))
                    if not isinstance(v,dict):raise ValueError('not object')
                except ValueError as e:issues.append({'pack':f.name,'entry':n,'error':str(e)})
            elif '/optifine/' in n and n.endswith('.properties'):counts['optifineProperties']+=1
            elif '/emf/' in n:counts['emfPaths']+=1
            elif '/etf/' in n:counts['etfPaths']+=1
        if counts:packs.append({'pack':f.name,'counts':dict(counts)})
    finally:
        if z:z.close()
mods=[]
for f in sorted((base/'mods').glob('*.jar')):
    if not f.name.startswith(('entity_model_features','entity_texture_features','fancymenu','konkrete')):continue
    with zipfile.ZipFile(f) as z:
        d=tomllib.loads(z.read('META-INF/neoforge.mods.toml').decode('utf8'))
        mods.append({'jar':f.name,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'mods':d.get('mods',[]),'dependencies':d.get('dependencies',{})})
fm=base/'config/fancymenu'
menu={'layoutFiles':sum(x.is_file() for x in (fm/'customization').rglob('*')),'customPanoramaFolders':sum(x.is_dir() for x in (fm/'panoramas').iterdir()),'localAssets':sum(x.is_file() for x in (fm/'assets').rglob('*'))}
configs={}
for n in ('entity_model_features.json','entity_texture_features.json'):
    d=json.loads((base/'config'/n).read_text(encoding='utf-8-sig'));configs[n]={k:v for k,v in d.items() if k in ('allowedCEM','animationLODDistance','modelUpdateFrequency','enableCustomTextures','enableEmissiveTextures','textureUpdateFrequency_V2')}
out={'assertions':5,'panorama':pan,'cemPacks':packs,'cemJsonIssues':issues,'installedMods':mods,'fancyMenu':menu,'selectedConfigFields':configs,'scope':'PNG chunks CRC/header only, CEM JSON syntax and mod metadata only; no texture path evaluation, face orientation, shader or rendering test'}
(root/'visual-extension-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
print(json.dumps({'assertions':5,'panoramaSize':pan[0]['dimensions'],'packs':packs,'issues':len(issues),'fancyMenu':menu,'mods':[x['jar'] for x in mods]}))
