"""Verify retained source, local data/model receipts, raw evidence and exact candidate."""
import hashlib, json, re, sys, zipfile
from pathlib import Path
root=Path(__file__).resolve().parents[1];here=root/"cycle13";e=here/"evidence"
stage=Path(sys.argv[1]);assert stage.is_absolute()
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def load(p):return json.loads(p.read_bytes())
pins=load(here/"upstream-pins.json");inventory=load(e/"upstream-inventory.json");assert len(pins)==len(inventory)==14
for p,i in zip(pins,inventory):
    assert all(i[k]==v for k,v in p.items())
    b=(root/p["dst"]).read_bytes()
    assert len(b)==p["size"] and blob(b)==p["blob"] and sha(b)==i["sha256"]
    assert b==(stage/"cycle13-runtime"/p["dst"].split("/")[2]/p["path"]).read_bytes()
std=load(e/"stdlib-manifest.json");assert len(std["exports"])==196 and std["toolchain"]=="go1.26.11"
assert (e/"stdlib-manifest.json").read_bytes()==(stage/"cycle13-stdlib/manifest.json").read_bytes()
for p in std["exports"].values():
    b=(stage/"cycle13-stdlib"/(p["sha256"]+".a")).read_bytes();assert len(b)==p["size"] and sha(b)==p["sha256"]
assert sum(p["size"] for p in std["exports"].values())==std["totalBytes"]==93371834
wheels=load(e/"wheel-pins.json");assert len(wheels)==23
for p in wheels:
    b=(stage/"cycle13-embedding/wheels"/p["filename"]).read_bytes();assert len(b)==p["size"] and sha(b)==p["sha256"]
model=load(e/"model-pins.json")
for p in model["files"]:
    b=(stage/"cycle13-embedding/model"/p["local"]).read_bytes();assert len(b)==p["size"] and sha(b)==p["sha256"] and (sha(b) if p["pinType"]=="sha256" else blob(b))==p["pin"]
for p in load(root/"cycle11/evidence/deps.json"):
    b=(stage/"cycle11-deps"/p["filename"]).read_bytes();assert sha(b)==p["sha256"] and len(b)==p["bytes"]
indexsha=sha((root/"app-builder/scripts/structural-index.cjs").read_bytes())
gosha=sha((root/"app-builder/scripts/go-symbols.go").read_bytes())
pysha=sha((root/"app-builder/scripts/python-symbols.py").read_bytes())
assert gosha==sha((here/"go-symbols.go").read_bytes()) and pysha==sha((here/"python-symbols.py").read_bytes())
t=load(e/"candidate-adapter-tests.json");assert len(t["passed"])==14 and t["indexSha256"]==indexsha and t["adapterSha256"]==gosha and t["pythonSha256"]==pysha
assert t["exeSha256"]==sha((stage/"cycle13-go/go-symbols.exe").read_bytes())
assert t["standardManifestSha256"]==sha((e/"stdlib-manifest.json").read_bytes())
assert len(load(e/"candidate-go-tests.json")["passed"])==14
assert len(load(e/"structural-tests.json")["passed"])==20 and load(e/"structural-tests.json")["sourceSha256"]==indexsha
r=load(e/"retrieval.json");assert r["planSha256"]==sha((here/"retrieval-plan.json").read_bytes())
assert [r["corpus"][n]["previous"]["typeErrors"] for n in ["sync","uuid","time","btree"]]==[51,22,11,10]
assert all(r["corpus"][n]["current"]["typeErrors"]==0 and not r["corpus"][n]["current"]["unresolvedImports"] for n in ["sync","uuid","time","btree"])
old=load(root/"cycle12/evidence/retrieval.json")
assert r["totals"]["cycle11"]["old-graph"]==old["totals"]["previous"]["graph"] and r["totals"]["cycle12"]["old-graph"]==old["totals"]["new"]["graph"]
ab=load(e/"chunk-ablation.json");assert sum(v["structural"]["full"] for v in ab["totals"].values())==37 and sum(v["ast-chunks"]["full"] for v in ab["totals"].values())==39
assert ab["inputEvidenceSha256"]==sha((e/"retrieval.json").read_bytes())
for doc in [r,ab,load(e/"semantic-retrieval.json")]:assert all(v["tokens"]<=3500 for row in doc["results"] for v in row["variants"].values())
infer=load(e/"semantic-inference.json");cand=load(e/"candidate-semantic.json")
assert len(cand["passed"])==7 and cand["indexSha256"]==indexsha and cand["rankerSha256"]==sha((root/"app-builder/scripts/semantic-ranker.py").read_bytes())
raw=(stage/"cycle13-retrieval/semantic-input.json").read_bytes();dataset=load(stage/"cycle13-retrieval/semantic-input.json")
assert sha(raw)==infer["inputSha256"]==cand["report"]["inputSha256"]==r["semanticInputSha256"]
assert (e/"semantic-inference.json").read_bytes()==(stage/"cycle13-retrieval/semantic-ranks.json").read_bytes()
assert infer["processed"]==cand["report"]["processed"]==287
assert infer["provider"]==cand["report"]["provider"]==["CPUExecutionProvider"]
assert all(cand["report"]["ranks"][q["id"]]["order"]==infer["ranks"][q["id"]]["order"] and cand["report"]["ranks"][q["id"]]["querySha256"]==sha(q["text"].encode()) for q in dataset["queries"])
sem=load(e/"semantic-retrieval.json");assert sem["totals"]["semantic"]["full"]==sem["totals"]["semantic-graph"]["full"]==11
assert sem["inferenceSha256"]==sha((e/"semantic-inference.json").read_bytes())
assert r["totals"]["new"]["ru-lexical"]["full"]==0
up=load(e/"upstream-tests.json")["runs"];assert len(up)==2
for folder,t,passed in zip(["time","btree"],up,[36,22]):
    raw=(stage/"cycle13-runtime"/(folder+".jsonl")).read_bytes();assert sha(raw)==t["rawSha256"]
    rows=[json.loads(line) for line in raw.splitlines() if line.strip()]
    states=[x for x in rows if x.get("Test") and x["Action"] in ("pass","fail","skip")]
    assert len(states)==t["passed"]==passed and all(x["Action"]=="pass" for x in states)
    assert t["failed"]==t["skipped"]==0 and t["exit"]==0 and not t["sourceDrift"]
obs=load(e/"benchmark-observed.json");base=load(e/"issue-baseline.json")
assert obs["planSha256"]==base["planSha256"]==sha((here/"benchmark-plan.json").read_bytes())
assert obs["oracleSha256"]==base["oracleSha256"]==sha((here/"issue-oracle_test.go").read_bytes())
assert obs["baselineSha256"]==sha((e/"issue-baseline.json").read_bytes())
raw=(stage/"cycle13-model/oracle-baseline.jsonl").read_bytes();assert sha(raw)==base["rawSha256"] and b"got 8 want 9" in raw
assert base["exit"]==1 and sum(x["status"]=="pass" for x in base["states"])==3
assert len(obs["runs"])==1 and not obs["complete"] and obs["runs"][0]["status"]=="unverified"
run=obs["runs"][0];work=stage/"cycle13-model/01-baseline";raw=(work/"events.jsonl").read_bytes()
assert sha(raw)==run["rawHash"] and sha((work/"prompt.txt").read_bytes())==run["promptHash"]
events=[json.loads(x) for x in raw.splitlines() if x.strip()]
assert [x["type"] for x in events]==["thread.started","turn.started","error","turn.failed"] and re.search(r"usage limit|rate limit",json.dumps(events),re.I)
host=load(e/"host-pins.json");assert len(host)==8
for p in host:
    b=(stage/"cycle13-host"/p["name"]).read_bytes();assert sha(b)==p["sha256"] and blob(b)==p["blob"]
bundle=load(e/"bundle-tests.json");assert len(bundle["passed"])==32 and bundle["memberCount"]==62 and bundle["hostRevision"]=="c8f76eee550af26a3005fd4c235f6d77f1c05c4e"
assert bundle["moduleHashes"]=={p["name"]:p["sha256"] for p in host}
package=load(e/"package-receipt.json");zpath=stage/"cycle13-skill/app-builder.skill";assert sha(zpath.read_bytes())==package["sha256"]
with zipfile.ZipFile(zpath) as z:
    assert len(z.namelist())==package["members"]==62
    assert set(z.namelist())=={"app-builder/"+n for n in package["member_sha256"]}
    for n,h in package["member_sha256"].items():
        assert sha(z.read("app-builder/"+n))==h==sha((root/"app-builder"/n).read_bytes())
manifest=load(root/"app-builder/manifest.json");assert manifest["approved"] is False and manifest["version"]=="0.13.0"
for f in e.glob("*.json"):
    assert not re.search(r"[A-Za-z]:\\{2,}[^\"\r\n]*AppBuilderLab",f.read_text(encoding="utf-8")),f.name
result={"sourceFiles":14,"stdlibExports":196,"stdlibBytes":std["totalBytes"],"goTypeErrorsBefore":94,"goTypeErrorsAfter":0,"modelFiles":len(model["files"]),"modelBytes":model["totalBytes"],"wheelCount":23,"candidateChecks":90,"originalTestPassEvents":58,"originalTestFailEvents":0,"originalTestSkipEvents":0,"independentModel":{"attempted":1,"valid":0,"planned":8,"stop":"provider usage/rate limit"},"package":{"members":62,"sha256":package["sha256"]},"approval":False}
(e/"verification.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
print(json.dumps(result))
