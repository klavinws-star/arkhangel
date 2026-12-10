import pathlib,sys
sys.path.insert(0,str(pathlib.Path(__file__).parent/"upstream/packaging/src"))
from packaging.markers import Marker
from packaging.requirements import Requirement,InvalidRequirement
for s in ['extra == "Foo_Bar" and (extra == "Baz_Qux")','(extra == "Foo_Bar" or extra == "Baz_Qux")','"Foo_Bar" == extra','extra == "Foo_Bar"']:
 print(s,"=>",str(Marker(s)))
for s in ['pkg @ https://example.invalid/a.whl\nother==1','pkg @ https://example.invalid/a.whl ; python_version >= "3.8"']:
 try: print(repr(s),"=>",repr(str(Requirement(s))))
 except InvalidRequirement as e: print("InvalidRequirement",str(e))

