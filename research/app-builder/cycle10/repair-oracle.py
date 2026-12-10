"""Frozen separately from model prompts. Execute only on owned disposable source copies."""
import json, pathlib, sys
root=pathlib.Path(sys.argv[1]).resolve()
sys.path.insert(0,str(root))
import packaging
from packaging.markers import Marker
from packaging.requirements import Requirement,InvalidRequirement
assert packaging.__version__=="24.2" and pathlib.Path(packaging.__file__).resolve().is_relative_to(root)
def eq(a,b): assert a==b,repr((a,b))
def normalized_markers():
 a=Marker('python_version >= "3.8" and (extra == "Foo_Bar" or "Baz.Qux" == extra)')
 b=Marker('python_version >= "3.8" and (extra == "foo-bar" or "baz-qux" == extra)')
 eq(str(a),str(b));eq(a,b);eq(hash(a),hash(b))
 for extra,v in [('foo-bar',True),('BAZ_qux',True),('other',False)]:
  eq(a.evaluate({"python_version":"3.12","extra":extra}),v)
def requirement_roundtrip():
 a=Requirement('Demo>=1; (extra == "FOO__Bar" or extra == "Baz.Qux") and os_name == "posix"')
 b=Requirement('demo>=1; (extra == "foo-bar" or extra == "baz-qux") and os_name == "posix"')
 eq(a,b);eq(hash(a),hash(b));eq(a,Requirement(str(a)))
def variable_preserve():
 eq(str(Marker('extra == python_version')),'extra == python_version')
 eq(str(Marker('python_version == extra')),'python_version == extra')
def flat_extra(): eq(str(Marker('extra == "FOO_Bar"')),'extra == "foo-bar"')
def normal_marker(): eq(str(Marker('os_name == "Foo_Bar" and python_version >= "3.8"')),'os_name == "Foo_Bar" and python_version >= "3.8"')
def nested_eval(): eq(Marker('extra == "foo" or (extra == "bar" and python_version >= "3.8")').evaluate({"extra":"bar","python_version":"3.12"}),True)
def reject_url():
 for c in ["\n","\r","\r\n","\v","\f","\u00a0","\u2028"]:
  try: Requirement("demo @ https://example.invalid/a"+c+"b")
  except InvalidRequirement: continue
  raise AssertionError("accepted URL whitespace "+repr(c))
def reject_end():
 for c in ["\n","\r","\u00a0"]:
  try: Requirement("demo @ https://example.invalid/a"+c)
  except InvalidRequirement: continue
  raise AssertionError("accepted final URL whitespace "+repr(c))
def valid_url():
 a=Requirement('demo[foo] @ https://example.invalid/a%20b.whl?x=1#hash ; python_version >= "3.8"')
 eq(a.url,"https://example.invalid/a%20b.whl?x=1#hash");eq(a,Requirement(str(a)));eq(a.extras,{"foo"});assert a.marker.evaluate({"python_version":"3.12"})
def spaces_tabs():
 for c in [" ","\t"," \t "]:
  a=Requirement("demo @ https://example.invalid/a"+c);eq(a.url,"https://example.invalid/a")
def ordinary_req():
 a=Requirement('Demo[foo]>=1.2,<2; python_version >= "3.8"');assert a.specifier.contains("1.5");assert not a.specifier.contains("2");eq(a,Requirement(str(a)))
tests={"nested":{"target":[normalized_markers,requirement_roundtrip,variable_preserve],"preserve":[flat_extra,normal_marker,nested_eval,ordinary_req]},"url":{"target":[reject_url,reject_end],"preserve":[valid_url,spaces_tabs,ordinary_req]}}
task=sys.argv[2];out=[]
for kind,checks in tests[task].items():
 for check in checks:
  try: check();out.append({"kind":kind,"name":check.__name__,"status":"passed"})
  except AssertionError as e: out.append({"kind":kind,"name":check.__name__,"status":"assertion","detail":str(e)})
  except Exception as e: out.append({"kind":kind,"name":check.__name__,"status":"error","type":type(e).__name__})
print(json.dumps(out,ensure_ascii=True))
sys.exit(1 if any(x["status"]!="passed" for x in out) else 0)

