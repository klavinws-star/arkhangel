import importlib.util,json,pathlib
p=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('source_test',p/'source-test.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
p=p/'evidence';data=json.loads((p/'retrieval.json').read_text(encoding='utf-8'));out=[]
for x in data:
 for kind,v in x['results'].items():
  z=m.S.inspect_source(m.D,v['candidate'],v['source_identities'],v['source_derivations'],m.I.identity,m.I.index)
  out.append({'id':x['case']['id'],'kind':kind,'result':z})
(p/'source-probe.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
print([(x['id'],x['kind'],x['result']['status']) for x in out])
