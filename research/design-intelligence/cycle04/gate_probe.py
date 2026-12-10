import sys,pathlib,json
root=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/"cycle02"))
from lookup import open_engine
from gate import assess
search=open_engine(root.parents[3]/"upstream-uupm")
from design_system import DesignSystemGenerator
cases=[
("clinical scheduling dashboard no dark mode",{"mode":{"allow":["light"]},"category":{"allow":["Medical Clinic","Patient Portal / Health Records","Calendar & Scheduling App"]}}),
("no glassmorphism minimal dashboard",{"style":{"deny":["Glassmorphism"]}}),
("digital asset management dense dashboard",{"category":{"allow":["File Manager & Transfer"]}}),
("museum gallery light mode",{"mode":{"allow":["light"]},"category":{"allow":["Museum/Gallery"]}}),
("ecommerce furniture light mode",{"mode":{"allow":["light"]}}),
("zzqqxx totally invented whisker trade",{"category":{"allow":["File Manager & Transfer"]}}),
("financial analytics dashboard no dark mode",{"mode":{"allow":["light"]}}),
("book reading tracker",{"category":{"allow":["Book & Reading Tracker"]}})]
g=DesignSystemGenerator();results=[]
for q,r in cases:
    d=g.generate(q);c={"mode":d["color_mode"],"style":d["style"]["name"],"category":d["category"],"pattern":d["pattern"]["name"]}
    results.append({"query":q,"requirements":r,"candidate":c,"gate":assess(r,c)})
(root/"evidence"/"gate-probe.json").write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding="utf-8")
for r in results:print(r["query"],r["candidate"],r["gate"])
