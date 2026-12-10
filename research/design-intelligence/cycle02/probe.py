"""Read-only experiments with pinned upstream, no persist or preview."""
import sys,json,pathlib
from collections import Counter
upstream=pathlib.Path(__file__).resolve().parents[4]/"upstream-uupm"/"src"/"ui-ux-pro-max"/"scripts"
# Explicit path argument supports a relocated clone. No download.
if len(sys.argv)>1: upstream=pathlib.Path(sys.argv[1]).resolve()
sys.path.insert(0,str(upstream))
from core import search
from design_system import DesignSystemGenerator,build_design_tokens
cases=[
("exact-style","glassmorphism","style"),
("technical","keyboard focus validation","ux"),
("ambiguous","font pairing elegant crypto",None),
("irrelevant","zzqqxx totally made up gibberish",None),
("hard-negative","sourdough starter crumb fermentation","product"),
("russian","интернет магазин мебели","product"),
("russian-english","интернет магазин мебели ecommerce furniture","product"),
("unseen","museum exhibition discovery calendar","product"),
("complex","dense clinical scheduling dashboard","product"),
("negation","no glassmorphism minimal dashboard","style"),
("rtl","متجر إلكتروني","product")]
records=[]
for ident,q,domain in cases:
    out=search(q,domain=domain,max_results=3,diagnostics=True)
    records.append(dict(id=ident,query=q,requested_domain=domain,actual_domain=out.get("domain"),runner_up=out.get("runner_up_domain"),count=out.get("count"),diagnostics=out.get("diagnostics"),results=out.get("results"),error=out.get("error")))
generator=DesignSystemGenerator()
designs=[]
for q,options in [("museum exhibition discovery calendar",{}),("dense clinical scheduling dashboard",{"density":9}),("интернет магазин мебели",{"lang":"ru"}),("zzqqxx totally made up gibberish",{}),("ecommerce furniture light mode",{"variance":8,"density":3})]:
    ds=generator.generate(q,project_name="Research probe",**options)
    designs.append({"query":q,"options":options,"category":ds["category"],"style":ds["style"],"pattern":ds["pattern"],"source_identities":ds["source_identities"],"activated_rules":ds["activated_rules"],"reasoning_default":ds["reasoning_default"],"constraints":ds["constraints"],"color_mode":ds["color_mode"],"colors":ds["colors"],"dials":ds["dials"],"dial_conflicts":ds["dial_conflicts"],"source_derivations":ds["source_derivations"],"tokens":build_design_tokens(ds)})
out={"python":sys.version,"cases":records,"designs":designs}
(pathlib.Path(__file__).parent/"evidence"/"retrieval.json").write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding="utf-8")
for r in records: print(r["id"],r["actual_domain"],r["count"],(r["diagnostics"] or {}).get("reason"),[(x.get("Product Type") or x.get("Style Category") or x.get("Issue") or x.get("Font Pairing Name")) for x in r["results"] or []])
for d in designs: print("design:",d["query"],d["category"],d["style"]["name"],d["pattern"]["name"],"default:",d["reasoning_default"])
