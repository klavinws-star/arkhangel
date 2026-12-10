import json,pathlib,sys
root=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/"cycle07"))
from identity import evaluate
sys.path.insert(0,str(root.parent/"cycle02"))
from lookup import open_engine,lookup
search=open_engine(root.parents[3]/"upstream-uupm")
from design_system import DesignSystemGenerator
D=json.loads((root.parent/"cycle06"/"registry.json").read_text(encoding="utf-8"))
cases=json.loads((root/"cases.json").read_text(encoding="utf-8"));g=DesignSystemGenerator();out=[]
for case in cases:
 brief=case["brief"];expected=case["category"];results={}
 for label,q in [("raw",brief),("keywords",case["keywords"])]:
  r=lookup(search,brief,q,"product")
  hits=[x.get("Product Type") for x in r["candidates"]]
  d=g.generate(q)
  c={"mode":d["color_mode"],"style":d["style"]["name"],"style_id":d["style"]["id"],"category":d["category"],"pattern":d["pattern"]["name"],"product_source":d["source_identities"].get("product"),"pattern_derivation":d["source_derivations"].get("pattern")}
  decision=evaluate(D,{"version":2,"requirements":case["requirements"]},c)
  results[label]={"query":q,"hits":hits,"top1_expected":hits[0]==expected if expected and hits else False if expected else None,"top3_expected":expected in hits if expected else None,"candidate":c,"decision":decision,"colors":d["colors"],"source_identities":d["source_identities"],"source_derivations":d["source_derivations"]}
 out.append({"case":case,"results":results})
 print(case["id"],[(k,v["hits"],v["candidate"]["category"],v["decision"]["status"]) for k,v in results.items()])
(root/"evidence"/"retrieval.json").write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding="utf-8")
