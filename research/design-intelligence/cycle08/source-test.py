import importlib.util,json,pathlib,unittest
r=pathlib.Path(__file__).resolve().parent.parent
def load(n):
 p=r/'design-intelligence'/'references'/(n+'.py')
 spec=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
I=load('identity-audit');S=load('source-audit');D=json.loads((r/'cycle06/registry.json').read_text(encoding='utf-8'))
C={'mode':'light','style':'Liquid Glass','style_id':'liquid-glass','category':'Podcast Platform','product_source':'Podcast Platform','pattern':'Hero + Features + CTA'}
src={'style':'liquid-glass','product':'Podcast Platform','landing':'Hero + Features + CTA'}
def check(c=C,s=src,d={}):return S.inspect_source(D,c,s,d,I.identity,I.index)
class T(unittest.TestCase):
 def test_equal(self):self.assertEqual(check()['status'],'manual_review_required')
 def test_style_mismatch(self):self.assertEqual(check(s={**src,'style':'glassmorphism'})['findings'][0]['status'],'unexplained_mismatch')
 def test_category_mismatch(self):self.assertEqual(check(s={**src,'product':'Weather App'})['findings'][0]['field'],'category')
 def test_missing(self):self.assertEqual(check(s={**src,'product':None})['findings'][0]['status'],'source_unresolved')
 def test_pattern_derived_not_approved(self):
  v=check(c={**C,'pattern':'custom synthetic'},d={'pattern':'app shell synthesis'})
  self.assertEqual(v['findings'][0]['status'],'derived_review_required');self.assertEqual(v['status'],'blocked')
 def test_pattern_mismatch(self):self.assertEqual(check(s={**src,'landing':'Hero + Testimonials + CTA'})['findings'][0]['status'],'unexplained_mismatch')
 def test_literal_not_semantic(self):
  spec={'version':2,'requirements':{'style':{'deny':['glassmorphism']}}}
  self.assertEqual(I.evaluate(D,spec,C)['status'],'manual_review_required')
  spec['requirements']['style']['deny'].append('liquid-glass')
  self.assertEqual(I.evaluate(D,spec,C)['status'],'blocked')
 def test_no_auto(self):self.assertFalse(check()['automatic_approval'])
if __name__=='__main__':unittest.main(verbosity=2)
