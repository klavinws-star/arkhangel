"""Verify retained evidence, exact external sources and official package."""
import hashlib, json, sys, zipfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
here=root/"cycle12"
e=here/"evidence"
stage=Path(sys.argv[1])
assert stage.is_absolute()
def sha(b): return hashlib.sha256(b).hexdigest()
def blob(b): return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def load(p): return json.loads(p.read_bytes())
pins=load(here/"upstream-pins.json")
inventory=load(e/"upstream-inventory.json")
assert len(pins)==len(inventory)==42
for p,i in zip(pins,inventory):
    assert all(i[k]==v for k,v in p.items())
    b=(root/p["dst"]).read_bytes()
    assert len(b)==p["size"] and blob(b)==p["blob"] and sha(b)==i["sha256"]
    assert b==(stage/"cycle12-runtime"/p["dst"].split("/")[2]/p["path"]).read_bytes()
for p in load(root/"cycle11/evidence/deps.json"):
    b=(stage/"cycle11-deps"/p["filename"]).read_bytes()
    assert sha(b)==p["sha256"] and len(b)==p["bytes"]
tests=load(e/"candidate-go-tests.json")
assert len(tests["passed"])==14
assert tests["exeSha256"]==sha((stage/"cycle12-go/go-symbols.exe").read_bytes())
assert tests["adapterSha256"]==sha((root/"app-builder/scripts/go-symbols.go").read_bytes())==sha((here/"go-symbols.go").read_bytes())
assert tests["indexSha256"]==sha((root/"app-builder/scripts/structural-index.cjs").read_bytes())
assert len(load(e/"go-tests.json")["passed"])==13
assert len(load(e/"structural-tests.json")["passed"])==20
assert load(e/"structural-tests.json")["sourceSha256"]==tests["indexSha256"]
assert len(load(e/"bundle-tests.json")["passed"])==32
r=load(e/"retrieval.json")
assert r["planSha256"]==sha((here/"retrieval-plan.json").read_bytes())
assert r["previousPlanSha256"]==sha((root/"cycle11/retrieval-plan.json").read_bytes())
for m in ["lexical","lexical40","structural","graph"]:
    assert r["totals"]["previous"][m]==load(root/"cycle11/evidence/retrieval.json")["totals"][m]
assert [r["totals"]["new"][m]["full"] for m in ["lexical","lexical40","structural","graph","focused"]]==[5,11,9,13,8]
assert all(v["tokens"]<=3500 for row in r["results"] for v in row["variants"].values())
up=load(e/"upstream-tests.json")["runs"]
assert len(up)==2
for folder,t,passed,skip in zip(["sync","uuid"],up,[31,201],[0,1]):
    raw=(stage/"cycle12-runtime"/(folder+".jsonl")).read_bytes()
    stderr=(stage/"cycle12-runtime"/(folder+".stderr.txt")).read_bytes()
    assert sha(raw)==t["rawSha256"] and sha(stderr)==t["stderrSha256"]
    rows=[json.loads(line) for line in raw.splitlines() if line.strip()]
    states=[x for x in rows if x.get("Test") and x["Action"] in ("pass","fail","skip")]
    assert sum(x["Action"]=="pass" for x in states)==t["passed"]==passed
    assert sum(x["Action"]=="skip" for x in states)==t["skipped"]==skip
    assert sum(x["Action"]=="fail" for x in states)==t["failed"]==0 and t["exit"]==0 and not t["sourceDrift"]
package=load(e/"package-receipt.json")
zpath=stage/"cycle12-skill/app-builder.skill"
assert sha(zpath.read_bytes())==package["sha256"]
with zipfile.ZipFile(zpath) as z:
    assert len(z.namelist())==package["members"]==61
    assert set(z.namelist())=={"app-builder/"+n for n in package["member_sha256"]}
    for n,h in package["member_sha256"].items():
        assert sha(z.read("app-builder/"+n))==h==sha((root/"app-builder"/n).read_bytes())
manifest=load(root/"app-builder/manifest.json")
assert manifest["approved"] is False and manifest["version"]=="0.12.0"
report={"sourceFiles":42,"experimentalGoChecks":13,"candidateGoChecks":14,"priorParserChecks":20,"hostChecks":32,"packageChecks":3,"originalTestPassEvents":232,"originalTestFailEvents":0,"originalTestSkipEvents":1,"modelSessions":0,"modelAvailability":"Not rechecked; previous cycle provider usage limit. No new model result.","package":{"members":61,"sha256":package["sha256"]},"approval":False}
(e/"verification.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
print(json.dumps(report))
