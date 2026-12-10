"""Acquire pinned data-only model and verify PyPI wheels, no remote model code."""
import hashlib, json, os, re, subprocess, sys, urllib.request, urllib.parse, zipfile, stat
from email.parser import BytesParser
from pathlib import Path
here=Path(__file__).resolve().parent
stage=Path(sys.argv[1])
assert stage.is_absolute() and stage.name=="cycle13-embedding" and (stage/"wheels").is_dir()
sha=lambda b:hashlib.sha256(b).hexdigest()
blob=lambda b:hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def get_json(url):
    with urllib.request.urlopen(url,timeout=20) as r:
        assert urllib.parse.urlparse(r.url).scheme=="https"
        return json.load(r)
wheels=[]
for p in sorted((stage/"wheels").glob("*.whl")):
    with zipfile.ZipFile(p) as z:
        ns=[n for n in z.namelist() if n.endswith(".dist-info/METADATA")]
        assert len(ns)==1
        m=BytesParser().parsebytes(z.read(ns[0]))
        name,version=m["Name"],m["Version"]
        assert re.fullmatch(r"[A-Za-z0-9_.-]+",name) and re.fullmatch(r"[A-Za-z0-9_.+!-]+",version)
        total=0;seen=set()
        for i in z.infolist():
            parts=i.filename.rstrip("/").split("/")
            assert all(x and x not in (".","..") and ":" not in x and "\\" not in x and not x.endswith(".") for x in parts),i.filename
            assert not stat.S_ISLNK(i.external_attr>>16) and i.filename.casefold() not in seen
            seen.add(i.filename.casefold());total+=i.file_size
            assert i.file_size<=120_000_000 and total<=300_000_000
    meta=get_json("https://pypi.org/pypi/"+name+"/"+version+"/json")
    items=[x for x in meta["urls"] if x["filename"]==p.name]
    assert len(items)==1 and not items[0].get("yanked")
    x=items[0];b=p.read_bytes()
    assert len(b)==x["size"] and sha(b)==x["digests"]["sha256"]
    wheels.append(dict(name=name,version=version,filename=p.name,sha256=sha(b),size=len(b),license=m.get("License-Expression") or m.get("License") or "see wheel metadata",requires=m.get_all("Requires-Dist",[]),url=x["url"]))
    print("VERIFIED WHEEL",name,version,flush=True)
assert len(wheels)>=3 and sum(x["size"] for x in wheels)<100_000_000
(here/"evidence/wheel-pins.json").write_text(json.dumps(wheels,indent=2)+"\n",encoding="utf-8")
lock="".join(x["name"]+"=="+x["version"]+" --hash=sha256:"+x["sha256"]+"\n" for x in wheels)
(stage/"requirements.lock").write_text(lock,encoding="utf-8")
target=stage/"deps"
assert not target.exists()
subprocess.run([sys.executable,"-I","-B","-m","pip","--isolated","install","--disable-pip-version-check","--no-index","--find-links",str(stage/"wheels"),"--no-deps","--require-hashes","--target",str(target),"-r",str(stage/"requirements.lock")],check=True,timeout=100)
model=stage/"model";model.mkdir(exist_ok=True)
repo="Xenova/multilingual-e5-small";rev="761b726dd34fb83930e26aab4e9ac3899aa1fa78"
orig="intfloat/multilingual-e5-small";origrev="614241f622f53c4eeff9890bdc4f31cfecc418b3"
spec=[
 (repo,rev,"onnx/model_quantized.onnx","model.onnx",118308185,"sha256","f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193"),
 (repo,rev,"tokenizer.json","tokenizer.json",17082730,"sha256","0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39"),
 (repo,rev,"config.json","config.json",658,"gitBlob","4104f38273cc595fd9500fd243124e9f6cf383dc"),
 (repo,rev,"README.md","PORT_README.md",1077,"gitBlob","53e76ac0e07cb45ebbf3870244998e0f08632d4f"),
 (orig,origrev,"README.md","UPSTREAM_README.md",497538,"gitBlob","e56327af55e9742caf76bff9ba83b6904cd2003d"),
]
receipts=[]
for repo,rev,p,n,size,kind,expected in spec:
    url="https://huggingface.co/"+repo+"/resolve/"+rev+"/"+p
    dest=model/n
    if not dest.exists():
        part=model/(n+".partial")
        assert not part.exists()
        try:
            with urllib.request.urlopen(url,timeout=45) as r,part.open("xb") as f:
                u=urllib.parse.urlparse(r.url)
                assert u.scheme=="https" and (u.hostname=="huggingface.co" or u.hostname.endswith(".huggingface.co") or u.hostname.endswith(".hf.co"))
                total=0
                while True:
                    b=r.read(1024*1024)
                    if not b:break
                    total+=len(b);assert total<=size
                    f.write(b)
            b=part.read_bytes();assert len(b)==size and (sha(b) if kind=="sha256" else blob(b))==expected
            part.rename(dest)
        except Exception:
            if part.exists(): part.unlink()
            raise
    b=dest.read_bytes();assert len(b)==size and (sha(b) if kind=="sha256" else blob(b))==expected
    receipts.append(dict(repo=repo,ref=rev,path=p,local=n,size=size,pinType=kind,pin=expected,sha256=sha(b),url=url))
    print("VERIFIED MODEL",n,size,flush=True)
report={"originalLicense":"MIT (upstream model card)","port":"Xenova ONNX conversion; upstream model card retained privately","files":receipts,"totalBytes":sum(x["size"] for x in receipts),"wheelCount":len(wheels)}
(here/"evidence/model-pins.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
print(json.dumps({"wheels":len(wheels),"modelBytes":report["totalBytes"]}),flush=True)
