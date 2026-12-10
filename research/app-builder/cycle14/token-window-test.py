"""Real tokenizer-only check of the exact experimental passage-window algorithm.
No ONNX inference; report coverage, not retrieval quality."""
import ast,hashlib,json,sys
from pathlib import Path
assert __debug__ and len(sys.argv)==3
stage,work=map(Path,sys.argv[1:]);here=Path(__file__).resolve().parent
p=stage/"model/tokenizer.json";assert p.stat().st_size==17082730 and hashlib.sha256(p.read_bytes()).hexdigest()=="0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39"
sys.path.insert(0,str(stage/"deps"))
from tokenizers import Tokenizer
tok=Tokenizer.from_file(str(p));tok.no_truncation();tok.no_padding()
assert tok.token_to_id("<s>")==0 and tok.token_to_id("<pad>")==1 and tok.token_to_id("</s>")==2
# Execute only the reviewed pure window planning statements from our own pinned experimental script, not model code.
source=(here/"windowed-ranker.py").read_bytes()
tree=ast.parse(source)
a=next(i for i,n in enumerate(tree.body) if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=="prefix" for t in n.targets))
b=next(i for i,n in enumerate(tree.body) if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=="config" for t in n.targets))
module=ast.Module(body=tree.body[a:b],type_ignores=[]);code=compile(module,"reviewed-window-plan","exec")
results=[]
for repo in ["state","table"]:
    raw=(work/(repo+"-input.json")).read_bytes();docs=json.loads(raw)["documents"][repo]
    scope={"tok":tok,"docs":docs};exec(code,scope)
    assert scope["original"]==scope["covered"] and all(len(w)<=192 for w in scope["windows"])
    for d in docs:
        full=tok.encode("passage: "+d["text"],add_special_tokens=False).ids
        selected=[w for w,o in zip(scope["windows"],scope["owners"]) if o==d["id"]]
        reconstructed=[]
        for i,w in enumerate(selected):
            assert w[0]==0 and w[-1]==2 and w[1:1+len(scope["prefix"])]==scope["prefix"]
            body=w[1+len(scope["prefix"]):-1]
            reconstructed.extend(body if i==0 else body[scope["overlap"]:])
        assert reconstructed==full[len(scope["prefix"]):]
    results.append({"repo":repo,"documents":len(docs),"windows":len(scope["windows"]),"longDocuments":scope["long"],"originalTokens":scope["original"],"coveredTokens":scope["covered"],"inputSha256":hashlib.sha256(raw).hexdigest()})
report={"algorithmSourceSha256":hashlib.sha256(source).hexdigest(),"results":results,"note":"Actual tokenizer and exact reassembly for every source document; no model inference or cache performance qualification."}
(here/"evidence/token-windows.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
print(json.dumps(report))
