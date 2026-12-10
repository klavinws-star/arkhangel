from pathlib import Path
import importlib.util,json,copy
r=Path(__file__).resolve().parent
src=r/'upstream/design-pro/skills/design-pro/scripts/check_acceptance.py'
spec=importlib.util.spec_from_file_location('upstream_acceptance',src);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
record=json.loads((r/'acceptance-record.json').read_text(encoding='utf-8'))
real=m.evaluate(record,r)
assert real['status']=='needs_revision' and real['gates']=={'functional':'pass','brief':'pending','motion':'not_applicable'}
# Controlled failure: same report, remove image evidence; self-declared pass must become pending.
bad=copy.deepcopy(record);bad['checks'][1]['evidence']=[{'kind':'screenshot','ref':'evidence/nonexistent-011.png','note':'intentional negative control'}]
negative=m.evaluate(bad,r)
assert negative['checks'][1]['effective_status']=='pending'
(r/'evidence/acceptance.json').write_text(json.dumps({'actual':real,'negative_control':negative,'scope':'Original check_acceptance.py checks record coherence only; no aesthetic judgement; author self-review'},indent=2),encoding='utf-8')
print(json.dumps(real,ensure_ascii=False,indent=2))
