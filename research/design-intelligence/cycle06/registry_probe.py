import sys,json,pathlib
from registry import assess
root=pathlib.Path(__file__).resolve().parent
D=json.loads((root/"registry.json").read_text(encoding="utf-8"))
sys.path.insert(0,str(root.parent/"cycle02"))
from lookup import open_engine
open_engine(root.parents[3]/"upstream-uupm")
from design_system import DesignSystemGenerator
# Before execution; test constraint matching, not search accuracy.
cases=[
("no glassmorphism minimal dashboard",{"style":{"deny":["glassmorphism"]}}),
("financial analytics dashboard no dark mode",{"mode":{"deny":["dark"]}}),
("museum exhibition catalog light mode",{"category":{"allow":["Museum/Gallery"]},"mode":{"allow":["light"]}}),
("digital file manager dashboard",{"category":{"allow":["File Manager & Transfer"]}}),
("medical appointment calendar no dark mode",{"category":{"allow":["Medical Clinic"]},"mode":{"allow":["light"]}}),
("book reading tracker",{"category":{"allow":["Book & Reading Tracker"]},"pattern":{"deny":["Hero + Testimonials + CTA"]}}),
("unknown crystalline whisper logistics",{"category":{"allow":["File Manager & Transfer"]}}),
("furniture ecommerce light mode",{"mode":{"allow":["light"]}})]
g=DesignSystemGenerator();out=[]
for query,r in cases:
 d=g.generate(query);c={"mode":d["color_mode"],"style":d["style"]["name"],"style_id":d["style"]["id"],"category":d["category"],"pattern":d["pattern"]["name"]}
 try:result=assess({"version":2,"requirements":r},c,D)
 except ValueError as e:result={"status":"invalid_requirement","error":str(e)}
 out.append({"query":query,"requirements":r,"candidate":c,"result":result})
(root/"evidence"/"registry-probe.json").write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding="utf-8")
for x in out:print(x["query"],x["candidate"],x["result"])
