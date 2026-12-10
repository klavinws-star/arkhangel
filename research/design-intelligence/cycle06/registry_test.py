import unittest,json,pathlib,copy
from registry import assess,index,resolve,build,PIN
root=pathlib.Path(__file__).resolve().parent
D=json.loads((root/"registry.json").read_text(encoding="utf-8"))
def spec(r):return {"version":2,"requirements":r}
class RegistryTests(unittest.TestCase):
 def test_deterministic(self):self.assertEqual(D,build(root.parents[3]/"upstream-uupm"))
 def test_source_rows(self):
  self.assertEqual(D["sources"]["styles.csv"]["rows"],89)
  self.assertEqual(D["sources"]["products.csv"]["rows"],194)
  self.assertTrue(D["sources"]["landing.csv"]["rows"]>0)
 def test_official_style(self):
  x=assess(spec({"style":{"allow":["minimalism-and-swiss-style"]}}),{"style":"Minimalism & Swiss Style","style_id":"minimalism-and-swiss-style"},D);self.assertEqual(x["status"],"manual_review_required")
 def test_pattern_official(self):self.assertEqual(assess(spec({"pattern":{"allow":["hero-features-cta"]}}),{"pattern":"Hero + Features + CTA"},D)["status"],"manual_review_required")
 def test_category_local(self):
  ident,status=resolve(D,index(D),"category","File Manager & Transfer");self.assertEqual(status,"known");self.assertTrue(ident.startswith("category.local."))
 def test_unknown(self):self.assertEqual(assess(spec({"mode":{"deny":["dark"]}}),{"mode":"cosmic"},D)["unresolved"],{"mode":"unknown"})
 def test_missing(self):self.assertEqual(assess(spec({"mode":{"deny":["dark"]}}),{},D)["missing"],["mode"])
 def test_mismatch(self):self.assertEqual(assess(spec({"style":{"deny":["glassmorphism"]}}),{"style":"Glassmorphism","style_id":"minimalism-and-swiss-style"},D)["unresolved"],{"style":"identity_mismatch"})
 def test_forbidden(self):self.assertEqual(assess(spec({"mode":{"deny":["тёмная"]}}),{"mode":"dark"},D)["violations"],["mode"])
 def test_conflict(self):
  with self.assertRaises(ValueError):assess(spec({"style":{"allow":["glassmorphism"],"deny":["Glassmorphism"]}}),{},D)
 def test_version(self):
  with self.assertRaises(ValueError):assess({"version":1,"requirements":{}},{},D)
 def test_unknown_requirement(self):
  with self.assertRaises(ValueError):assess(spec({"category":{"allow":["unknown invented"]}}),{},D)
 def test_ambiguous(self):
  d=copy.deepcopy(D);d["fields"]["mode"]["mode.light"]["aliases"].append("ambiguous");d["fields"]["mode"]["mode.dark"]["aliases"].append("ambiguous")
  self.assertEqual(assess(spec({"mode":{"allow":["light"]}}),{"mode":"ambiguous"},d)["unresolved"],{"mode":"ambiguous"})
 def test_inactive(self):
  d=copy.deepcopy(D);d["fields"]["style"]["style.upstream.glassmorphism"]["status"]="deprecated"
  self.assertEqual(assess(spec({"style":{"allow":["minimalism-and-swiss-style"]}}),{"style":"glassmorphism"},d)["unresolved"],{"style":"inactive"})
 def test_legacy_mode(self):self.assertEqual(assess(spec({"mode":{"allow":["светлая"]}}),{"mode":"light"},D)["status"],"manual_review_required")
 def test_no_auto(self):self.assertFalse(assess(spec({}),{},D)["automatic_approval"])
if __name__=="__main__":unittest.main(verbosity=2)
