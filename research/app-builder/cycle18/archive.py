"""Cumulative exact staged research archive; fast Git-blob verification."""
import hashlib, subprocess, sys, zipfile, stat
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1])
assert out.is_absolute() and out.name=="app-builder-cycle18-checkpoint.zip" and not out.exists()
def git(*args): return subprocess.check_output(["git","-C",str(root),*args])
assert git("branch","--show-current").decode().strip()=="research/app-builder"
entries={}
for line in git("ls-files","-s","-z","--",".").split(b"\0"):
    if not line: continue
    meta,raw=line.split(b"\t",1)
    mode,oid,stage=meta.decode("ascii").split()
    n=raw.decode("utf-8")
    assert mode in ("100644","100755") and stage=="0" and n not in entries
    entries[n]=oid
assert len(entries)==len({n.casefold() for n in entries})
data={}
def sha(b): return hashlib.sha256(b).hexdigest()
for n,oid in sorted(entries.items()):
    p=root/n
    assert not p.is_symlink() and p.is_file() and not getattr(p.lstat(),"st_file_attributes",0)&0x400
    if n=="SHA256SUMS.txt": continue
    b=p.read_bytes()
    assert hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()==oid,n
    data[n]=b
s="".join(sha(b)+"  "+n+"\n" for n,b in sorted(data.items())).encode("utf-8")
(root/"SHA256SUMS.txt").write_bytes(s)
data["SHA256SUMS.txt"]=s
with zipfile.ZipFile(out,"x",compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for n,b in sorted(data.items()):
        zi=zipfile.ZipInfo(n,date_time=(2026,12,10,0,0,0))
        zi.compress_type=zipfile.ZIP_DEFLATED
        zi.external_attr=(stat.S_IFREG|0o644)<<16
        z.writestr(zi,b)
with zipfile.ZipFile(out) as z:
    assert z.testzip() is None and sorted(z.namelist())==sorted(data)
    for n,b in data.items(): assert z.read(n)==b,n
    for line in z.read("SHA256SUMS.txt").decode().splitlines():
        h,n=line.split("  ",1);assert sha(z.read(n))==h,n
print("ARCHIVE",len(data),"HASHED",len(data)-1,"SHA256",sha(out.read_bytes()))
