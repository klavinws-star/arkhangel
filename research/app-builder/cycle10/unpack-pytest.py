"""Extract only reviewed pinned pure Python wheels into an owned lab dependency directory."""
import hashlib, json, pathlib, sys, zipfile, stat
stage=pathlib.Path(sys.argv[1]);out=stage/"deps"
assert stage.is_absolute() and stage.name=="cycle10-pytest" and not out.exists()
pins=json.loads((pathlib.Path(__file__).parent/"evidence/pytest-pins.json").read_text(encoding="utf-8"))
out.mkdir()
seen=set();total=0
for p in pins:
 f=stage/"wheels"/p["filename"]
 assert hashlib.sha256(f.read_bytes()).hexdigest()==p["sha256"]
 with zipfile.ZipFile(f) as z:
  for i in z.infolist():
   n=i.filename
   if i.is_dir(): continue
   parts=n.split("/")
   assert all(x and x not in (".","..") and "\\" not in x and ":" not in x for x in parts)
   assert not stat.S_ISLNK(i.external_attr>>16) and n.lower() not in seen and not n.endswith((".pth",".exe",".dll",".so",".pyd"))
   assert i.file_size<2_000_000
   seen.add(n.lower());total+=i.file_size;assert total<10_000_000
   b=z.read(i);assert len(b)==i.file_size
   target=out.joinpath(*parts);target.parent.mkdir(parents=True,exist_ok=True)
   with target.open("xb") as h:h.write(b)
print("EXTRACTED",len(seen),"FILES",total,"BYTES")

