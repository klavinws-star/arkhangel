import pathlib,zipfile,json,collections,struct,hashlib
root=pathlib.Path(__file__).parent
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA')
assets=collections.defaultdict(list); packstats=[]; findings=[]; pngs={}; models=[]; langs=[]
def loc(s,kind,ext):
    if ':' in s:ns,key=s.split(':',1)
    else:ns,key='minecraft',s
    return 'assets/'+ns+'/'+kind+'/'+key+ext
def scan(name,entries,read,custom):
    c=collections.Counter()
    for n in entries:
        if not n.startswith('assets/'):continue
        assets[n].append(name)
        if not custom:continue
        try:
            if n.endswith('.png'):
                b=read(n);c['png']+=1
                if b[:8]!=b'\x89PNG\r\n\x1a\n' or len(b)<24 or b[12:16]!=b'IHDR':raise ValueError('invalid PNG header')
                w,h=struct.unpack('>II',b[16:24]);pngs[(name,n)]=(w,h)
                if not w or not h:raise ValueError('zero dimension')
            elif n.endswith('.png.mcmeta'):
                c['animationMetadata']+=1;d=json.loads(read(n))
                if 'animation' in d:findings.append({'kind':'animation_review','pack':name,'file':n,'animation':d['animation']})
            elif n.endswith('.json') and '/models/' in n:
                c['models']+=1;d=json.loads(read(n));models.append((name,n,d))
            elif n.endswith('.json') and '/lang/' in n:
                c['lang']+=1;d=json.loads(read(n));langs.append((name,n,len(d)))
                if not isinstance(d,dict) or any(not isinstance(v,str) for v in d.values()):raise ValueError('non-string translation')
        except Exception as e:findings.append({'kind':'parse','pack':name,'file':n,'error':str(e)})
    if custom:packstats.append({'name':name,**c})
for f in [base.parent/'1.21.1'/'1.21.1.jar',*sorted((base/'mods').glob('*.jar'))]:
    with zipfile.ZipFile(f) as z:scan(f.name,z.namelist(),z.read,False)
for f in sorted((base/'resourcepacks').iterdir()):
    if f.is_dir():
        names={str(x.relative_to(f)).replace('\\','/'):x for x in f.rglob('*') if x.is_file()}
        scan(f.name,names,lambda n:names[n].read_bytes(),True)
    elif f.suffix=='.zip':
        with zipfile.ZipFile(f) as z:scan(f.name,z.namelist(),z.read,True)
for name,n,d in models:
    if not isinstance(d,dict):continue
    parent=d.get('parent')
    if isinstance(parent,str) and not parent.startswith('builtin/') and parent not in ('minecraft:builtin/generated','minecraft:builtin/entity') and loc(parent,'models','.json') not in assets:findings.append({'kind':'missing_parent_candidate','pack':name,'file':n,'ref':parent})
    for key,v in d.get('textures',{}).items():
        if isinstance(v,str) and not v.startswith('#') and loc(v,'textures','.png') not in assets:findings.append({'kind':'missing_texture_candidate','pack':name,'file':n,'ref':v})
# local animation dimensions for simple vertical strip defaults only; do not assume custom frames are invalid
for a in [x for x in findings if x['kind']=='animation_review']:
    dim=pngs.get((a['pack'],a['file'][:-7]));d=a['animation']
    if dim and isinstance(d,dict):
        w,h=dim;fw=d.get('width',w);fh=d.get('height',fw)
        a['dimensions']=dim;a['simpleGridValid']=isinstance(fw,int) and isinstance(fh,int) and fw>0 and fh>0 and w%fw==0 and h%fh==0
        if a['simpleGridValid']:
            count=w//fw*(h//fh);a['frameCount']=count;a['outOfRangeFrames']=[v for v in d.get('frames',[]) if isinstance(v,int) and not 0<=v<count]
opt=(base/'options.txt').read_text(encoding='utf8',errors='replace');selected=next((x for x in opt.splitlines() if x.startswith('resourcePacks:')),None)
menu=base/'config/fancymenu';menu_files=[str(x.relative_to(menu)).replace('\\','/') for x in menu.rglob('*') if x.is_file() and x.suffix in ('.txt','.json')]
out={'scope':'candidate union of top-level jars and all installed resourcepacks; not selected effective stack, no atlas/custom loader/OptiFine/EMF resolution; PNG headers only','packs':packstats,'assetsUnion':len(assets),'findings':findings,'findingCounts':dict(collections.Counter(x['kind'] for x in findings)),'savedResourcePacks':selected,'fancyMenuTextFiles':len(menu_files),'fancyMenuFileList':menu_files,'langFiles':langs}
(root/'visual-audit.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
print(json.dumps({k:v for k,v in out.items() if k not in ('findings','fancyMenuFileList','langFiles')},indent=2))
