"""Verify retained evidence and actual source/package pins; no activation."""
import hashlib, json, re, sys, zipfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
here=root/"cycle11"
stage=Path(sys.argv[1])
assert stage.is_absolute()
def sha(b): return hashlib.sha256(b).hexdigest()
def load(p): return json.loads(p.read_bytes())
def gitblob(b): return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
e=here/"evidence"
pins=load(here/"upstream-pins.json")
inventory=load(e/"upstream-inventory.json")
assert len(pins)==len(inventory)==24
for p,i in zip(pins,inventory):
    assert all(i[k]==v for k,v in p.items())
    b=(root/p["dst"]).read_bytes()
    assert len(b)==p["size"] and gitblob(b)==p["blob"] and sha(b)==i["sha256"]
for p in load(e/"deps.json"):
    b=(stage/"cycle11-deps"/p["filename"]).read_bytes()
    assert sha(b)==p["sha256"] and len(b)==p["bytes"]
for n in ["structural-index.cjs","python-symbols.py"]:
    assert (here/n).read_bytes()==(root/"app-builder/scripts"/n).read_bytes()
obs=load(e/"benchmark-observed.json")
assert obs["planSha256"]==sha((here/"benchmark-plan.json").read_bytes())
assert obs["oracleSha256"]==sha((here/"repair-oracle.mjs").read_bytes())
assert obs["baselineSha256"]==sha((e/"runtime-baseline.json").read_bytes())
assert not obs["complete"] and len(obs["runs"])==1
run=obs["runs"][0]
work=stage/"cycle11-benchmark/01-baseline"
raw=(work/"events.jsonl").read_bytes()
assert sha(raw)==run["rawHash"] and sha((work/"prompt.txt").read_bytes())==run["promptHash"]
events=[json.loads(l) for l in raw.splitlines() if l.strip()]
assert any("usage limit" in json.dumps(x).lower() for x in events if x.get("type") in ("error","turn.failed"))
assert run["status"]=="unverified" and run["exitCode"]==1
base=load(e/"runtime-baseline.json")
candidate=load(e/"author-executed.json")
assert candidate["patchSha256"]==sha((e/"author-patch.json").read_bytes())
assert base["lockSha256"]==candidate["lockSha256"]==sha((here/"runtime-lock.json").read_bytes())==sha((stage/"cycle11-runtime/package-lock.json").read_bytes())
for r in [base,candidate]:
    assert r["typecheck"]["exit"]==0 and r["upstream"]["exit"]==0 and r["upstream"]["passed"]==53 and r["upstream"]["failed"]==0
assert base["upstream"]["namesSha256"]==candidate["upstream"]["namesSha256"]
for n,r in [("baseline",base),("author-v1",candidate)]:
    tap=(stage/"cycle11-runtime"/("ava-"+n+".tap")).read_bytes()
    assert sha(tap)==r["upstream"]["stdoutSha256"]
    assert re.search(rb"(?m)^# pass 53\r?$",tap) and re.search(rb"(?m)^# fail 0\r?$",tap) and not re.search(rb"(?im)^ok .*# (skip|todo)",tap)
assert len(base["oracle"]["tests"])==len(candidate["oracle"]["tests"])==9
assert [x["name"] for x in base["oracle"]["tests"]]==[x["name"] for x in candidate["oracle"]["tests"]]
assert sum(x["kind"]=="target" and x["status"]=="assertion" for x in base["oracle"]["tests"])==5
assert sum(x["kind"]=="preserve" and x["status"]=="passed" for x in base["oracle"]["tests"])==4
assert all(x["status"]=="passed" for x in candidate["oracle"]["tests"])
package=load(e/"package-receipt.json")
zpath=stage/"cycle11-skill/app-builder.skill"
assert sha(zpath.read_bytes())==package["sha256"]
with zipfile.ZipFile(zpath) as z:
    assert len(z.namelist())==package["members"]==60
    assert set(z.namelist())=={"app-builder/"+n for n in package["member_sha256"]}
    for n,h in package["member_sha256"].items():
        assert sha(z.read("app-builder/"+n))==h==sha((root/"app-builder"/n).read_bytes())
assert load(root/"app-builder/manifest.json")["approved"] is False
assert len(load(e/"structural-tests.json")["passed"])==20
assert len(load(e/"bundle-tests.json")["passed"])==32
# Redact only the new regression report, retain exact original locally.
f=e/"repair-gate-regression.json"
private=stage/"cycle11-private-evidence"
private.mkdir(exist_ok=True)
original=private/f.name
if not original.exists(): original.write_bytes(f.read_bytes())
raw=original.read_bytes()
s=raw.decode("utf-8")
s,n=re.subn(r"[A-Za-z]:\\+[^\"\r\n]*?AppBuilderLab\\+public-worktree\\+research\\+app-builder", "<lab>",s)
assert not re.search(r"[A-Za-z]:\\{2,}",s)
json.loads(s)
f.write_bytes(s.encode("utf-8"))
receipt={"file":f.name,"rawSha256":sha(raw),"publicSha256":sha(f.read_bytes()),"replacements":n,"notice":"Machine-specific paths redacted. Raw hashes refer to original bytes retained privately. Outcomes unchanged."}
(e/"public-redaction.json").write_text(json.dumps(receipt,indent=2)+"\n",encoding="utf-8")
report={"externalSourceFiles":len(pins),"dependencyTarballs":3,"runtimeLockSha256":base["lockSha256"],"model":{"attempted":1,"observed":0,"planned":10,"stop":"provider usage limit","rawEvidenceVerified":True},"originalTests":{"baseline":53,"author":53,"identitySha256":base["upstream"]["namesSha256"],"skips":0},"authorRepair":{"targetBefore":0,"targetAfter":5,"preservationBefore":4,"preservationAfter":4,"typecheck":True,"independentModel":False},"package":{"members":60,"sha256":package["sha256"]},"approval":False}
(e/"verification.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
print(json.dumps(report))
