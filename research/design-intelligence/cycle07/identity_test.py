import unittest,json,pathlib,copy
from identity import audit,evaluate
D=json.loads((pathlib.Path(__file__).resolve().parent.parent/"cycle06"/"registry.json").read_text(encoding="utf-8"))
C={"mode":"light","style":"Minimalism & Swiss Style","style_id":"minimalism-and-swiss-style","category":"Podcast Platform","product_source":"Podcast Platform","pattern":"Hero + Features + CTA"}
class Tests(unittest.TestCase):
 def test_known(self):self.assertEqual(audit(D,C)["status"],"manual_review_required")
 def test_mismatch_unrequested(self):
  v=evaluate(D,{"version":2,"requirements":{"mode":{"allow":["light"]}}},{**C,"style_id":"glassmorphism"})
  self.assertEqual(v["requirements"]["status"],"manual_review_required");self.assertEqual(v["identity"]["identities"]["style"]["status"],"identity_mismatch");self.assertEqual(v["status"],"blocked")
 def test_missing_id(self):self.assertIn("style_id",audit(D,{**C,"style_id":None})["issues"])
 def test_invalid_id(self):self.assertEqual(audit(D,{**C,"style_id":1})["identities"]["style_id"]["status"],"invalid")
 def test_source_absent(self):self.assertEqual(audit(D,{**C,"product_source":None})["identities"]["category"]["source_status"],"no_source")
 def test_source_conflict(self):self.assertEqual(audit(D,{**C,"product_source":"Weather App"})["identities"]["category"]["source_status"],"source_mismatch")
 def test_synthetic(self):self.assertEqual(audit(D,{**C,"pattern":"synthetic custom layout","pattern_derivation":"app_shell"})["identities"]["pattern"]["status"],"derived_unregistered")
 def test_unknown(self):self.assertEqual(audit(D,{**C,"pattern":"unknown label"})["identities"]["pattern"]["status"],"unknown")
 def test_deprecated(self):
  v=audit(D,{**C,"style":"Hero-Centric Design","style_id":"hero-centric-design"})["identities"]["style"]
  self.assertEqual(v["status"],"deprecated");self.assertFalse(v["replacement_hint"]["accepted"]);self.assertTrue(v["replacement_hint"]["matches"])
 def test_supplemental(self):
  i,r=next((i,r) for i,r in D["fields"]["style"].items() if r["status"]=="supplemental")
  self.assertEqual(audit(D,{**C,"style":r["label"],"style_id":i})["identities"]["style"]["status"],"supplemental")
 def test_ambiguous(self):
  d=copy.deepcopy(D);d["fields"]["mode"]["mode.dark"]["aliases"].append("light")
  self.assertEqual(audit(d,C)["identities"]["mode"]["status"],"ambiguous")
 def test_no_approval(self):self.assertFalse(evaluate(D,{"version":2,"requirements":{}},C)["automatic_approval"])
 def test_requirement_violation(self):self.assertEqual(evaluate(D,{"version":2,"requirements":{"mode":{"deny":["light"]}}},C)["requirements"]["violations"],["mode"])
if __name__=="__main__":unittest.main(verbosity=2)
