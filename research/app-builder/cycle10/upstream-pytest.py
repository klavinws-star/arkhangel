"""Run actual pinned original pytest files, without global plugins or cache."""
import json, hashlib, os, pathlib, sys, xml.etree.ElementTree as ET
root=pathlib.Path(sys.argv[1]).resolve();deps=pathlib.Path(sys.argv[2]).resolve()
sys.path[:0]=[str(root),str(deps)]
os.environ["PYTEST_DISABLE_PLUGIN_AUTOLOAD"]="1"
import packaging, pytest
assert packaging.__version__=="24.2" and pathlib.Path(packaging.__file__).resolve().is_relative_to(root)
assert pytest.__version__=="8.3.5" and pathlib.Path(pytest.__file__).resolve().is_relative_to(deps)
xml=root/"result.xml"
rc=pytest.main(["-q","--disable-warnings","-p","no:cacheprovider","--confcutdir",str(root/"tests"),"--junitxml",str(xml),str(root/"tests/test_markers.py"),str(root/"tests/test_requirements.py")])
if not xml.exists(): sys.exit(int(rc) or 3)
rows=[]
for c in ET.parse(xml).iter("testcase"):
 name=c.attrib.get("classname","")+"::"+c.attrib["name"]
 status="failed" if c.find("failure") is not None else "error" if c.find("error") is not None else "skipped" if c.find("skipped") is not None else "passed"
 rows.append((name,status))
assert rows and len(set(n for n,s in rows))==len(rows)
counts={s:sum(1 for n,x in rows if x==s) for s in ["passed","failed","error","skipped"]}
print("ARK_UPSTREAM_RESULT "+json.dumps(dict(exit=int(rc),counts=counts,identitiesSha256=hashlib.sha256(json.dumps(sorted(n for n,s in rows),ensure_ascii=True).encode()).hexdigest(),nonpassing=[dict(name=n,status=s) for n,s in rows if s!="passed"]),ensure_ascii=True))
sys.exit(int(rc))

