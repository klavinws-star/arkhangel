"""Explicit low-to-high pack stack, limited vanilla 1.21.1 model/atlas semantics."""
import pathlib,json,zipfile,collections
def files(p):
    p=pathlib.Path(p)
    if p.is_dir():
        for f in p.rglob('*'):
            if f.is_file():yield f.relative_to(p).as_posix(),f.read_bytes()
    else:
        with zipfile.ZipFile(p) as z:
            for n in z.namelist():
                if not n.endswith('/') and (n.startswith('assets/') or n=='pack.mcmeta') and z.getinfo(n).file_size<=16*1024*1024:yield n,z.read(n)
def rid(s,kind,ext):
    ns,k=s.split(':',1) if ':' in s else ('minecraft',s)
    return 'assets/'+ns+'/'+kind+'/'+k+ext
def build(packs):
    effective={};langs={};atlas_sources=collections.defaultdict(list);unsupported=[]
    for p in packs:
        for n,b in files(p):
            if n=='pack.mcmeta':
                d=json.loads(b)
                if d.get('filter') or d.get('overlays'):raise ValueError('filters/overlays require native stack')
            if not n.startswith('assets/'):continue
            effective[n]=(str(p),b)
            if '/lang/' in n and n.endswith('.json'):langs.setdefault(n,{}).update(json.loads(b))
            if '/atlases/' in n and n.endswith('.json'):atlas_sources[n].extend(json.loads(b).get('sources',[]))
    atlas=set()
    for n,sources in atlas_sources.items():
        for s in sources:
            kind=s.get('type','').split(':')[-1]
            if kind=='single':
                ref=s['resource'];atlas.add(s.get('sprite',ref) if rid(ref,'textures','.png') in effective else '')
            elif kind=='directory':
                src=s['source'].rstrip('/')+'/';prefix=s.get('prefix','')
                for f in effective:
                    if f.startswith('assets/') and '/textures/' in f and f.endswith('.png'):
                        ns,tail=f[7:].split('/textures/',1)
                        if tail.startswith(src):atlas.add(ns+':'+prefix+tail[len(src):-4])
            else:unsupported.append(kind)
    return effective,langs,atlas,unsupported
def resolve(model,eff,atlas):
    visited=set();chain=[];textures={};elements=None
    def load(mid):
        nonlocal elements
        if mid in visited:raise ValueError('parent cycle '+mid)
        if mid.split(':')[-1].startswith('builtin/'):return
        visited.add(mid);n=rid(mid,'models','.json')
        if n not in eff:raise ValueError('missing parent/model '+mid)
        d=json.loads(eff[n][1])
        if 'loader' in d:raise ValueError('custom loader unsupported')
        if d.get('parent'):load(d['parent'])
        textures.update(d.get('textures',{}))
        if 'elements' in d:elements=d['elements']
        chain.append((mid,eff[n][0]))
    def ref(v):
        seen=set()
        while v.startswith('#'):
            k=v[1:]
            if k in seen:raise ValueError('texture cycle '+k)
            seen.add(k)
            if k not in textures:raise ValueError('undefined texture '+k)
            v=textures[k]
        v=v if ':' in v else 'minecraft:'+v
        return {'id':v,'exists':rid(v,'textures','.png') in eff or v in atlas}
    load(model)
    used=[f['texture'] for e in elements or [] for f in e.get('faces',{}).values() if 'texture' in f]
    if 'particle' in textures:used.append('#particle')
    resolved={r['id']:r for r in (ref(v) for v in sorted(set(used)))}
    return {'chain':chain,'textures':list(resolved.values())}
