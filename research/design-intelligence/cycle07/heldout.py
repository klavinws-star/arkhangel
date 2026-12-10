import json,pathlib,sys
from identity import evaluate
root=pathlib.Path(__file__).resolve().parent
D=json.loads((root.parent/"cycle06"/"registry.json").read_text(encoding="utf-8"))
sys.path.insert(0,str(root.parent/"cycle02"))
from lookup import open_engine
open_engine(root.parents[3]/"upstream-uupm")
from design_system import DesignSystemGenerator
cases=[
("podcast archive episode listening library light mode only",{"category":{"allow":["Podcast Platform"]},"mode":{"allow":["light"]}}),
("music instrument learning practice app no glassmorphism",{"category":{"allow":["Music Instrument Learning"]},"style":{"deny":["glassmorphism"]}}),
("погодный дашборд прогноз осадков только светлая тема",{"category":{"allow":["Weather App"]},"mode":{"allow":["light"]}}),
("hotel booking reservation app dark mode only",{"category":{"allow":["Hotel/Hospitality"]},"mode":{"allow":["dark"]}}),
("legal services lawyer appointment site no hero testimonials",{"category":{"allow":["Legal Services"]},"pattern":{"deny":["Hero + Testimonials + CTA"]}}),
("word crossword puzzle game no glassmorphism",{"category":{"allow":["Word & Crossword Game"]},"style":{"deny":["glassmorphism"]}}),
("photography studio portrait portfolio booking",{"category":{"allow":["Photography Studio"]}}),
("xqz jvkk blorp fzz",{"category":{"allow":["Weather App"]}}),
("educational app student lessons no dark mode",{"category":{"allow":["Educational App"]},"mode":{"deny":["dark"]}})]
g=DesignSystemGenerator();out=[]
for query,r in cases:
 d=g.generate(query);c={"mode":d["color_mode"],"style":d["style"]["name"],"style_id":d["style"]["id"],"category":d["category"],"pattern":d["pattern"]["name"],"product_source":d.get("source_identities",{}).get("product"),"pattern_derivation":d.get("source_derivations",{}).get("pattern")}
 result=evaluate(D,{"version":2,"requirements":r},c)
 out.append({"query":query,"requirements":r,"candidate":c,"result":result})
 print(query,repr(c),result["status"],result["requirements"]["violations"],result["identity"]["issues"])
(root/"evidence"/"heldout.json").write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding="utf-8")
