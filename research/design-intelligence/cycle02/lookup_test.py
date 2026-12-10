import json,pathlib,unittest
from lookup import open_engine,lookup
class LookupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine=staticmethod(open_engine(pathlib.Path(__file__).resolve().parents[4]/"upstream-uupm"))
    def test_exact(self):
        r=lookup(self.engine,"glassmorphism","glassmorphism","style")
        self.assertEqual(r["candidates"][0]["Style ID"],"glassmorphism")
    def test_negative_abstains(self):
        r=lookup(self.engine,"zzqqxx totally made up gibberish","zzqqxx totally made up gibberish","product")
        self.assertEqual(r["status"],"no_evidence");self.assertFalse(r["automatic_design"])
    def test_russian_raw(self):
        self.assertEqual(lookup(self.engine,"интернет магазин мебели","интернет магазин мебели","product")["status"],"no_evidence")
    def test_agent_translation(self):
        r=lookup(self.engine,"интернет магазин мебели","ecommerce furniture","product")
        self.assertTrue(r["candidates"]);self.assertEqual(r["brief"],"интернет магазин мебели")
    def test_ambiguous_never_auto(self):
        r=lookup(self.engine,"dense clinical scheduling dashboard","dense clinical scheduling dashboard","product")
        self.assertEqual(r["status"],"candidate_review_required");self.assertFalse(r["automatic_design"])
    def test_invalid_domain(self):
        with self.assertRaises(ValueError):lookup(self.engine,"brief","keywords","unknown")
    def test_blank(self):
        with self.assertRaises(ValueError):lookup(self.engine,"brief"," ","style")
    def test_preserve_negation(self):
        r=lookup(self.engine,"no glassmorphism","minimalism","style")
        self.assertEqual(r["brief"],"no glassmorphism");self.assertFalse(r["automatic_design"])
if __name__=="__main__":unittest.main(verbosity=2)
