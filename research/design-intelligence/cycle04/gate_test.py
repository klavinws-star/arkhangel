import unittest
from gate import assess
class GateTests(unittest.TestCase):
    def test_denial(self):self.assertEqual(assess({"mode":{"deny":["dark"]}},{"mode":"dark"})["violations"],["mode"])
    def test_missing(self):self.assertEqual(assess({"mode":{"allow":["light"]}}, {})["missing"],["mode"])
    def test_case(self):self.assertEqual(assess({"mode":{"allow":["Light"]}},{"mode":" LIGHT "})["status"],"manual_review_required")
    def test_style(self):self.assertEqual(assess({"style":{"deny":["Glassmorphism"]}},{"style":"Glassmorphism"})["status"],"blocked")
    def test_category(self):self.assertEqual(assess({"category":{"allow":["Medical Clinic"]}},{"category":"RPA / Automation Dashboard"})["status"],"blocked")
    def test_multiple(self):self.assertEqual(assess({"mode":{"allow":["light"]},"style":{"deny":["Glassmorphism"]}},{"mode":"dark","style":"Glassmorphism"})["violations"],["mode","style"])
    def test_unknown(self):
        with self.assertRaises(ValueError):assess({"foo":{"allow":["x"]}},{})
    def test_malformed(self):
        with self.assertRaises(ValueError):assess({"mode":{"deny":"dark"}},{})
    def test_conflict(self):
        with self.assertRaises(ValueError):assess({"mode":{"deny":["dark"],"allow":["dark"]}},{})
    def test_no_auto(self):self.assertFalse(assess({}, {})["automatic_approval"])
if __name__=="__main__":unittest.main(verbosity=2)
