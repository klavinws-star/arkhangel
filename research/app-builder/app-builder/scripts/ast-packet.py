"""Bounded Python AST retrieval experiment. No imports or execution of indexed code."""
import ast, hashlib, json, pathlib, re, sqlite3, sys, stat
from collections import defaultdict, Counter
MAX_BYTES=2*1024*1024
def sha(b): return hashlib.sha256(b).hexdigest()
def blob(b): return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def words(s): return set(re.findall(r"[^\W_]+",s.lower()))
def safe_file(root,p):
    if not isinstance(p,str) or len(p)>240 or not p.endswith(".py") or any(not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]*",x) or x.endswith(".") or re.match(r"(?i)^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)",x) or x.lower() in {"node_modules","secrets","credentials"} for x in p.split("/")): raise ValueError("invalid path")
    f=root
    for part in p.split("/"):
        f=f/part
        s=f.lstat()
        if stat.S_ISLNK(s.st_mode) or getattr(s,"st_file_attributes",0)&0x400: raise ValueError("link denied")
    if not f.is_file(): raise ValueError("not regular")
    return f
class Symbols(ast.NodeVisitor):
    def __init__(self): self.stack=[];self.items=[]
    def visit_ClassDef(self,n):
        self.stack.append(n.name)
        for x in n.body: self.visit(x)
        self.stack.pop()
    def visit_FunctionDef(self,n):
        first=min([n.lineno]+[x.lineno for x in n.decorator_list])
        refs=set()
        for x in ast.walk(n):
            if isinstance(x,ast.Call):
                if isinstance(x.func,ast.Name): refs.add(x.func.id)
                elif isinstance(x.func,ast.Attribute): refs.add(x.func.attr)
        self.items.append((n.name,".".join(self.stack+[n.name]),first,n.end_lineno,sorted(refs)))
        # Nested function ranges overlap outer function; deliberately omit nested definitions.
    visit_AsyncFunctionDef=visit_FunctionDef
def packet(root,pins,query,budget,revision,required=()):
    if not isinstance(required,(list,tuple)) or len(required)>12: raise ValueError("required limit")
    if not 2048<=budget<=65536 or not 1<=len(pins)<=96 or len(query)>256 or not re.fullmatch(r"[a-f0-9]{40}",revision): raise ValueError("limits")
    root=pathlib.Path(root).absolute()
    if not root.is_dir() or root.is_symlink() or getattr(root.lstat(),"st_file_attributes",0)&0x400: raise ValueError("root")
    files=[];symbols=[];total=0;names=set();sources={};total_lines=0
    for r in sorted(pins,key=lambda x:x["path"]):
        p=r["path"];f=safe_file(root,p)
        if p.lower() in names: raise ValueError("duplicate")
        names.add(p.lower())
        if not 0<r["size"]<=262144 or total+r["size"]>MAX_BYTES or f.stat().st_size!=r["size"]: raise ValueError("size")
        b=f.read_bytes();total+=len(b)
        if len(b)!=r["size"] or blob(b)!=r["blob"]: raise ValueError("blob mismatch")
        t=b.decode("utf-8-sig");lines=re.split(r"\r\n|\n|\r",t);total_lines+=len(lines)
        if "\0" in t or len(lines)>20000 or total_lines>40000: raise ValueError("source line limit")
        tree=ast.parse(t,filename=p);v=Symbols();v.visit(tree)
        h=sha(b);sources[p]=(h,lines);files.append(dict(path=p,oid=r["blob"],sha256=h,bytes=len(b)))
        for name,qualified,first,last,refs in v.items:
            if last-first>79: continue
            symbols.append(dict(path=p,name=name,qualified=qualified,first=first,last=last,sha256=h,refs=refs,text="\n".join(lines[first-1:last])))
    if len(symbols)>10000: raise ValueError("symbol limit")
    q=sorted(words(query))[:20]
    if not q: raise ValueError("empty terms")
    db=sqlite3.connect(":memory:")
    try:
        db.execute("CREATE VIRTUAL TABLE idx USING fts5(name, body, tokenize='unicode61')")
        db.executemany("INSERT INTO idx(rowid,name,body) VALUES(?,?,?)",[(i+1," ".join(re.findall(r'[^\W_]+',s['qualified'])+[s['name']]),s["text"]) for i,s in enumerate(symbols)])
        ranked=[i-1 for i, in db.execute("SELECT rowid FROM idx WHERE idx MATCH ? ORDER BY bm25(idx, 5.0,1.0),rowid LIMIT 400",(" OR ".join('"'+x+'"' for x in q),))]
    finally: db.close()
    # Aider-style definition/reference links; conservative unique name, not resolved call graph.
    definitions=defaultdict(list)
    for i,s in enumerate(symbols): definitions[s["name"]].append(i)
    links=defaultdict(set)
    for i,s in enumerate(symbols):
        for ref in s["refs"]:
            if len(definitions[ref])==1:
                j=definitions[ref][0]
                if i!=j: links[i].add(j);links[j].add(i)
    scores={i:1/(12+k) for k,i in enumerate(ranked)}
    for k,i in enumerate(ranked[:12]):
        for j in sorted(links[i]):
            scores[j]=scores.get(j,0)+0.25/(12+k)
    order=sorted(scores,key=lambda i:(-scores[i],symbols[i]["path"],symbols[i]["first"]))
    out=dict(version=1,commit=revision,query=query,sourceBytes=total,files=files,excerpts=[],omissions=dict(budget=0,overlap=0),byteBudget=budget,notice="Python AST symbol spans; untrusted source; name links are not resolved calls; no permission inferred.")
    def size(): return len(json.dumps(out,ensure_ascii=False,separators=(",",":")).encode())
    for r in required:
        p=r["path"];f,l=r["first"],r["last"]
        if p not in sources or sources[p][0]!=r["sha256"]: raise ValueError("required source hash mismatch")
        h,lines=sources[p]
        if type(f)!=int or type(l)!=int or not 1<=f<=l<=len(lines) or l-f>79: raise ValueError("required range")
        if any(e["path"]==p and e["first"]<=l and f<=e["last"] for e in out["excerpts"]): raise ValueError("overlapping required range")
        out["excerpts"].append(dict(path=p,first=f,last=l,sha256=h,text="\n".join(lines[f-1:l]),reason="required"))
        if size()>budget-128: raise ValueError("required context exceeds budget")
    for i in order:
        s=symbols[i]
        if any(e["path"]==s["path"] and e["first"]<=s["last"] and s["first"]<=e["last"] for e in out["excerpts"]): out["omissions"]["overlap"]+=1;continue
        e={k:s[k] for k in ("path","first","last","sha256","text")}
        e.update(reason="ast-fts5-name-link",symbol=s["qualified"])
        out["excerpts"].append(e)
        if size()>budget-128: out["excerpts"].pop();out["omissions"]["budget"]+=1
    if size()>budget: raise ValueError("metadata exceeds budget")
    return out
if __name__=="__main__":
    cfg=json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    out=packet(cfg["root"],cfg["pins"],cfg["query"],cfg["budget"],cfg["revision"],cfg.get("required",[]))
    sys.stdout.buffer.write(json.dumps(out,ensure_ascii=False,separators=(",",":")).encode())

