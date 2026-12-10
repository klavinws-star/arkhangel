from pathlib import Path
import importlib.util,json
r=Path(__file__).resolve().parent
src=r.parent/'cycle11/upstream/design-pro/skills/design-pro/scripts/check_acceptance.py'
spec=importlib.util.spec_from_file_location('upstream_acceptance',src);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
record=json.loads((r/'acceptance-record.json').read_text(encoding='utf-8'));result=m.evaluate(record,r)
assert result['status']=='needs_revision' and result['gates']=={'functional':'pass','brief':'pending','motion':'not_applicable'}
(r/'evidence/acceptance.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result,indent=2))
