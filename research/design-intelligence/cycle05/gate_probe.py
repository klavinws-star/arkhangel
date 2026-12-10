import sys,pathlib,json,importlib.util
root=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/"cycle02"))
from lookup import open_engine
from gate import assess
spec=importlib.util.spec_from_file_location("old",root.parent/"cycle04"/"gate.py");old=importlib.util.module_from_spec(spec);spec.loader.exec_module(old)
search=open_engine(root.parents[3]/"upstream-uupm")
from design_system import DesignSystemGenerator
# Frozen before generation. Some requirements are intentionally aliases.
cases=[
("medical appointment calendar no dark mode",{"mode":{"allow":["светлая"]},"category":{"allow":["клиника"]}}),
("no glassmorphism minimal dashboard",{"style":{"deny":["стекло"]}}),
("museum exhibition catalog light mode",{"category":{"allow":["музей"]},"mode":{"allow":["светлая"]}}),
("digital file manager dashboard",{"category":{"allow":["file manager"]}}),
("book reading tracker",{"category":{"allow":["category.book"]},"pattern":{"deny":["pattern.testimonials"]}}),
("financial analytics dashboard no dark mode",{"mode":{"deny":["тёмная"]}}),
("furniture ecommerce light mode",{"mode":{"allow":["mode.light"]}}),
("unknown crystalline whisper logistics",{"category":{"allow":["category.files"]}})]
g=DesignSystemGenerator();out=[]
for q,r in cases:
 d=g.generate(q);c={"mode":d["color_mode"],"style":d["style"]["name"],"category":d["category"],"pattern":d["pattern"]["name"]}
 out.append({"query":q,"requirements":r,"candidate":c,"old":old.assess(r,c),"new":assess({"version":1,"requirements":r},c)})
(root/"evidence"/"gate-probe.json").write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding="utf-8")
for x in out:print(x["query"],x["old"]["status"],x["new"])
