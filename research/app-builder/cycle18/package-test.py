"""Reuse the actual cycle07 official validators and Anthropic packager."""
import sys,json
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/"cycle07"))
from tooling import SKILL,validate_pack,read_properties,export_candidate
assert len(sys.argv)==2
out=Path(sys.argv[1])
assert out.is_absolute() and out.name=="cycle18-skill"
assert not validate_pack(SKILL)
assert read_properties(SKILL).metadata["version"]=="0.18.0"
receipt=export_candidate(SKILL,out)
assert receipt["members"]==len(receipt["member_sha256"])
receipt["checks"]=["official Agent Skills reference validation","actual version 0.18.0","Anthropic ZIP exact member readback"]
(here/"evidence/package-receipt.json").write_text(json.dumps(receipt,indent=2)+"\n",encoding="utf-8")
print("PACKAGE "+str(receipt["members"])+" "+receipt["sha256"])
