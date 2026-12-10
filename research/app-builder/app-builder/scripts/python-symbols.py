"""Static Python symbols via the real CPython AST. Input is already hash-verified text.
Qualified references are conservative static candidates, not runtime binding guarantees."""
import ast, json, sys, posixpath
def module(p):
    p=p.removeprefix("src/").removesuffix(".py").replace("/",".")
    return p.removesuffix(".__init__")
def index(files):
    mods={module(f["path"]):f["path"] for f in files}
    if len(mods)!=len(files): raise ValueError("ambiguous module paths")
    entries=[];imports={};trees={};names={}
    for f in files:
        p=f["path"];m=module(p);t=ast.parse(f["text"],filename=p);trees[p]=t
        aliases={};ambig=set()
        def bind(a,b):
            if a in aliases and aliases[a]!=b: ambig.add(a)
            aliases[a]=b
        for n in t.body:
            if isinstance(n,ast.Import):
                for a in n.names: bind(a.asname or a.name.split(".")[0],a.name if a.asname else a.name.split(".")[0])
            elif isinstance(n,ast.ImportFrom):
                pkg=m if p.endswith("/__init__.py") else m.rpartition(".")[0]
                parts=pkg.split(".") if pkg else []
                if n.level>len(parts)+1: continue
                prefix=".".join(parts[:len(parts)-n.level+1]) if n.level else ""
                target=".".join(x for x in [prefix,n.module] if x)
                for a in n.names:
                    if a.name!="*":bind(a.asname or a.name,target+"."+a.name)
        for a in ambig:aliases.pop(a,None)
        imports[p]=aliases
        def walk(body,scope="",cls=None):
            for n in body:
                if isinstance(n,(ast.ClassDef,ast.FunctionDef,ast.AsyncFunctionDef)):
                    qualified=scope+n.name
                    key=m+"."+qualified
                    start=min([n.lineno]+[x.lineno for x in n.decorator_list])
                    end=n.end_lineno
                    kind="class" if isinstance(n,ast.ClassDef) else "function"
                    if kind=="class":end=max(n.lineno,n.body[0].lineno-1)
                    entries.append(dict(path=p,name=n.name,qualified=qualified,key=key,first=start,last=end,kind=kind,node=n,cls=cls))
                    names.setdefault(key,[]).append(key)
                    walk(n.body,qualified+".",qualified if kind=="class" else cls)
                elif isinstance(n,(ast.Assign,ast.AnnAssign)) and not scope:
                    targets=n.targets if isinstance(n,ast.Assign) else [n.target]
                    for a in targets:
                        if isinstance(a,ast.Name):
                            key=m+"."+a.id
                            entries.append(dict(path=p,name=a.id,qualified=a.id,key=key,first=n.lineno,last=n.end_lineno,kind="assignment",node=n,cls=None))
                            names.setdefault(key,[]).append(key)
        walk(t.body)
    out=[]
    for e in entries:
        n=e.pop("node");e["cuts"]=sorted({x.end_lineno for x in ast.walk(n) if isinstance(x,ast.stmt) and x is not n and e["first"]<=x.end_lineno<e["last"]});cls=e.pop("cls");p=e["path"];m=module(p);refs={}
        # Only imported names not locally rebound (including parameters), self attributes and unshadowed module definitions.
        local=set()
        if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef)):
            local={x.arg for x in ast.walk(n.args) if isinstance(x,ast.arg)}
        for x in ast.walk(n):
            if isinstance(x,ast.Name) and isinstance(x.ctx,(ast.Store,ast.Del)): local.add(x.id)
            if isinstance(x,(ast.Import,ast.ImportFrom)):local.update(a.asname or a.name.split(".")[0] for a in x.names)
        for c in ast.walk(n):
            if not isinstance(c,ast.Call):continue
            f=c.func;parts=[]
            while isinstance(f,ast.Attribute):parts.insert(0,f.attr);f=f.value
            if not isinstance(f,ast.Name):continue
            name=f.id;tail="".join("."+x for x in parts)
            if name in ("self","cls") and cls and len(parts)==1:
                k=m+"."+cls+tail;why="python-self-candidate"
            elif name in local:continue
            elif name in imports[p]:
                k=imports[p][name]+tail;why="python-import-candidate"
            else:k=m+"."+name+tail;why="python-module-candidate"
            if k!=e["key"] and len(names.get(k,[]))==1:refs[k]=why
        e["links"]=[dict(key=k,kind=v) for k,v in sorted(refs.items())]
        out.append(e)
    return out
if __name__=="__main__":
    data=json.loads(sys.stdin.buffer.read())
    sys.stdout.buffer.write(json.dumps(index(data),ensure_ascii=False,separators=(",",":")).encode())
