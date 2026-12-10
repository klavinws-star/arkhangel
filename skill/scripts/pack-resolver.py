"""Trusted explicit low-to-high directory/ZIP pack order. Limited vanilla model/tag/lang subset."""
import pathlib,zipfile,json,collections,re,hashlib,argparse
def ident(s):return s if ':' in s else 'minecraft:'+s
def path_for(id,kind,ext,side='assets'):
    ns,key=ident(id).split(':',1)
    if not re.fullmatch('[a-z0-9_.-]+',ns) or not re.fullmatch('[a-z0-9_./-]+',key) or '..' in key.split('/'):raise ValueError('bad resource ID')
    return f'{side}/{ns}/{kind}/{key}{ext}'
class Stack:
    def __init__(self,paths):
        self.packs=[];self.index=collections.defaultdict(list)
        for i,p in enumerate(map(pathlib.Path,paths)):
            if not p.exists():raise FileNotFoundError(p)
            if p.is_dir():
                names={x.relative_to(p).as_posix() for x in p.rglob('*') if x.is_file() and not x.is_symlink()}
            else:
                with zipfile.ZipFile(p) as z:names=set(z.namelist())
            self.packs.append(p)
            if 'pack.mcmeta' in names:
                meta=json.loads(self.read(i,'pack.mcmeta'))
                if meta.get('filter') or meta.get('overlays'):raise ValueError('filters/overlays require native stack')
            for n in names:
                if n.startswith(('assets/','data/')):self.index[n].append(i)
    def read(self,i,n):
        p=self.packs[i]
        if p.is_dir():
            f=(p/n).resolve()
            if not f.is_relative_to(p.resolve()) or f.stat().st_size>8*1024*1024:raise ValueError('path or size')
            return f.read_bytes()
        with zipfile.ZipFile(p) as z:
            if z.getinfo(n).file_size>8*1024*1024:raise ValueError('size')
            return z.read(n)
    def docs(self,n):return [(i,json.loads(self.read(i,n))) for i in self.index.get(n,[])]
    def model(self,id,active=()):
        id=ident(id)
        if id in ('minecraft:builtin/generated','minecraft:builtin/entity'):return {}
        if id in active:raise ValueError('parent cycle '+id)
        n=path_for(id,'models','.json');v=self.docs(n)
        if not v:raise ValueError('missing model '+id)
        i,d=v[-1]
        if 'loader' in d:raise ValueError('custom loader '+id)
        parent=self.model(d['parent'],active+(id,)) if 'parent' in d else {}
        out={**parent,**d,'textures':{**parent.get('textures',{}),**d.get('textures',{})}}
        return out
    def textures(self,id):
        d=self.model(id);t=d.get('textures',{});out={}
        def resolve(v,seen=()):
            if v.startswith('#'):
                k=v[1:]
                if k in seen:raise ValueError('texture cycle '+k)
                if k not in t:raise ValueError('unbound variable '+k)
                return resolve(t[k],seen+(k,))
            return ident(v)
        for k,v in t.items():
            try:
                target=resolve(v);out[k]={'id':target,'present':path_for(target,'textures','.png') in self.index}
            except ValueError as e:out[k]={'error':str(e)}
        return out
    def tag(self,id,active=()):
        id=ident(id)
        if id in active:raise ValueError('tag cycle '+id)
        docs=self.docs(path_for(id,'tags/item','.json','data'))
        if not docs:raise ValueError('missing tag '+id)
        raw=[]
        for i,d in docs:
            if d.get('replace'):raw=[]
            raw.extend(d.get('values',[]))
        out=set()
        for v in raw:
            required=v.get('required',True) if isinstance(v,dict) else True
            v=v['id'] if isinstance(v,dict) else v
            if v.startswith('#'):
                try:out.update(self.tag(v[1:],active+(id,)))
                except ValueError as e:
                    if required or not str(e).startswith("missing tag "):raise
            else:out.add(ident(v)) # registry validity not checked
        return sorted(out)
    def lang(self,id):
        result={}
        for i,d in self.docs(path_for(id,'lang','.json')):result.update(d)
        return result
