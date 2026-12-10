import ast, hashlib, importlib.util, json, pathlib, tempfile, unittest, sys, os
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("ast_packet",HERE/"ast-packet.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
REV="1"*40
class Checks(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=pathlib.Path(self.tmp.name)
  self.raw=b'def helper(x):\n    return x+1\n\n@decorator\ndef use_helper(x):\n    return helper(x)\n'
  self.pins=[self.put("code.py",self.raw),self.put("test_code.py",b'def test_increment():\n    assert use_helper(1)==2\n')]
 def tearDown(self): self.tmp.cleanup()
 def put(self,p,b):
  f=self.root/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b);return dict(path=p,size=len(b),blob=m.blob(b))
 def packet(self,q="helper",budget=4096,required=()):
  return m.packet(self.root,self.pins,q,budget,REV,required)
 def test_exact_hashes_and_decorator(self):
  out=self.packet()
  e=next(e for e in out["excerpts"] if e["symbol"]=="use_helper")
  self.assertEqual((e["first"],e["last"]),(4,6));self.assertEqual(e["sha256"],m.sha(self.raw));self.assertEqual(e["text"],'@decorator\ndef use_helper(x):\n    return helper(x)')
 def test_graph_expands_callers(self):
  out=self.packet("increment")
  self.assertIn("use_helper",[e["symbol"] for e in out["excerpts"]])
 def test_determinism(self): self.assertEqual(self.packet(),self.packet())
 def test_budget(self): self.assertLessEqual(len(json.dumps(self.packet(budget=2048),ensure_ascii=False,separators=(",",":")).encode()),2048)
 def test_required(self):
  out=self.packet("unmatched",required=[dict(path="code.py",first=1,last=2,sha256=m.sha(self.raw))]);self.assertEqual(out["excerpts"][0]["reason"],"required")
 def test_stale_range(self):
  with self.assertRaisesRegex(ValueError,"hash mismatch"): self.packet(required=[dict(path="code.py",first=1,last=2,sha256="0"*64)])
 def test_required_overlap(self):
  r=dict(path="code.py",first=1,last=2,sha256=m.sha(self.raw))
  with self.assertRaisesRegex(ValueError,"overlapping"):self.packet(required=[r,r])
 def test_tamper(self):
  (self.root/"code.py").write_bytes(self.raw.replace(b"x+1",b"x+2"))
  with self.assertRaisesRegex(ValueError,"blob mismatch"): self.packet()
 def test_bad_path(self):
  self.pins[0]["path"]="../code.py"
  with self.assertRaisesRegex(ValueError,"invalid path"): self.packet()
 def test_device_name(self):
  self.pins[0]["path"]="CON.py"
  with self.assertRaisesRegex(ValueError,"invalid path"): self.packet()
 def test_duplicate(self):
  self.pins.append(self.pins[0].copy())
  with self.assertRaisesRegex(ValueError,"duplicate"): self.packet()
 def test_syntax_error(self):
  self.pins=[self.put("broken.py",b"def broken(:\n")]
  with self.assertRaises(SyntaxError): self.packet()
 def test_non_ascii_line_separator(self):
  b='def f():\n    x="a\u2028b"\n    return x\n'.encode()
  self.pins=[self.put("unicode.py",b)]
  e=self.packet("return")["excerpts"][0];self.assertEqual(e["last"],3);self.assertIn("return x",e["text"])
 def test_required_budget(self):
  b=b'def f():\n    x="'+b'a'*4000+b'"\n'
  self.pins=[self.put("big.py",b)]
  with self.assertRaisesRegex(ValueError,"exceeds budget"): self.packet(budget=2048,required=[dict(path="big.py",first=1,last=2,sha256=m.sha(b))])
 def test_long_function_omitted(self):
  b=b'def huge():\n'+b'    x=1\n'*85
  self.pins=[self.put("long.py",b)]
  self.assertEqual(self.packet("huge")["excerpts"],[])
if __name__=="__main__":
 suite=unittest.defaultTestLoader.loadTestsFromTestCase(Checks)
 result=unittest.TextTestRunner(verbosity=2).run(suite)
 if result.wasSuccessful():
  (HERE/"evidence/ast-checks.json").write_text(json.dumps(dict(passed=result.testsRun,failed=0,parser=sys.version.split()[0],sqlite=m.sqlite3.sqlite_version,sourceSha256=m.sha((HERE/"ast-packet.py").read_bytes())),indent=2)+"\n",encoding="utf-8")
 sys.exit(not result.wasSuccessful())

