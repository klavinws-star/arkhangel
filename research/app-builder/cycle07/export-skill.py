"""Export a verified, inactive research candidate using upstream Anthropic packager."""
from tooling import *
if len(sys.argv)!=2:
    raise SystemExit("Pass a fresh owned output directory")
out=Path(sys.argv[1])
if not out.is_absolute() or out.name!="cycle07-skill":
    raise SystemExit("Expected dedicated cycle07-skill directory")
report=export_candidate(SKILL,out)
(HERE/"evidence"/"package-receipt.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
print("VERIFIED EXPORTED MEMBERS "+str(report["members"])+" SHA256 "+report["sha256"])
