"""Unpack exact pinned NPM tarballs, no lifecycle scripts."""
import hashlib, json, pathlib, sys, tarfile, re
stage=pathlib.Path(sys.argv[1]);root=stage/"node_modules"
assert stage.is_absolute() and stage.name=="cycle11-deps" and not root.exists()
pins=json.loads((pathlib.Path(__file__).parent/"evidence/deps.json").read_text(encoding="utf-8"))
root.mkdir()
for p in pins:
 f=stage/p["filename"];assert hashlib.sha256(f.read_bytes()).hexdigest()==p["sha256"]
 dst=root/p["name"];dst.mkdir();seen=set();total=0
 with tarfile.open(f,"r:gz") as t:
  for i in t:
   parts=i.name.split("/")
   assert parts[0]=="package" and len(parts)>1
   parts=parts[1:];assert all(x and x not in (".","..") and re.fullmatch(r"[A-Za-z0-9_.@+-]+",x) and not x.endswith(".") for x in parts),i.name
   if i.isdir(): continue
   assert i.isfile() and i.size<=25_000_000 and "/".join(parts).lower() not in seen,i.name
   seen.add("/".join(parts).lower());total+=i.size;assert total<100_000_000
   target=dst.joinpath(*parts);target.parent.mkdir(parents=True,exist_ok=True)
   with t.extractfile(i) as h, target.open("xb") as o: 
    b=h.read();assert len(b)==i.size;o.write(b)
 print("EXTRACTED",p["name"],len(seen),total)
