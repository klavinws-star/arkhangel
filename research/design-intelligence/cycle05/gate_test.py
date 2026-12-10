import unittest
from gate import assess,index
def s(r):return {"version":1,"requirements":r}
class Test(unittest.TestCase):
 def test_alias(self):self.assertEqual(assess(s({"mode":{"allow":["светлая"]}}),{"mode":" LIGHT "})["status"],"manual_review_required")
 def test_id(self):self.assertEqual(assess(s({"style":{"deny":["style.glass"]}}),{"style":"Glassmorphism"})["violations"],["style"])
 def test_unknown_candidate(self):self.assertEqual(assess(s({"style":{"deny":["glass"]}}),{"style":"unknown"})["unknown"],["style"])
 def test_missing(self):self.assertEqual(assess(s({"mode":{"allow":["light"]}}),{})["missing"],["mode"])
 def test_unknown_rule(self):
  with self.assertRaises(ValueError):assess(s({"style":{"deny":["x"]}}),{})
 def test_conflict(self):
  with self.assertRaises(ValueError):assess(s({"style":{"allow":["стекло"],"deny":["Glassmorphism"]}}),{})
 def test_ambiguity(self):
  with self.assertRaises(ValueError):index({"version":1,"fields":{"mode":{"mode.a":["x"],"mode.b":["X"]}}})
 def test_version(self):
  with self.assertRaises(ValueError):assess({"version":2,"requirements":{}},{})
 def test_type(self):
  with self.assertRaises(ValueError):assess(s({"mode":{"allow":"light"}}),{})
 def test_field(self):
  with self.assertRaises(ValueError):assess(s({"foo":{"deny":["x"]}}),{})
 def test_scope(self):
  with self.assertRaises(ValueError):assess(s({"category":{"allow":["light"]}}),{})
 def test_no_auto(self):self.assertFalse(assess(s({}),{})["automatic_approval"])
if __name__=="__main__":unittest.main(verbosity=2)
