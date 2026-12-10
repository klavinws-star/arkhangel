import pathlib,json,csv,hashlib,collections
root=pathlib.Path(__file__).parent
qa=pathlib.Path(r'D:\MinecraftColony_1211\development\Kingdoms-Git\v11\rc5_qa_20261209_234358\progression_qa')
old=json.loads((root.parent/'005/classified-findings.json').read_text(encoding='utf8'));targets={e['to'].split('|',1)[1] for e in old['missing']}
def read(n):
    f=qa/n;return json.loads(f.read_text(encoding='utf-8-sig'))
candidate=read('missing_template_candidates.json');unresolved=read('unresolved_queue_after_26.json')
def rows(d):return d.get('rows',d.get('templates',[]))
def ident(x):return x.get('id',x.get('template',x.get('missing')))
cand={ident(x):x for x in rows(candidate)};u={ident(x):x for x in rows(unresolved)}
assert None not in cand and len(cand)==len(rows(candidate)) and None not in u and len(u)==len(rows(unresolved))
out={'scope':'compare historical lab findings to existing developer static reports; not installed repair or runtime validation','oldUnique':len(targets),'developerCandidateCount':len(cand),'developerUnresolvedCount':len(u),'overlapCandidate':len(targets&cand.keys()),'overlapUnresolved':len(targets&u.keys()),'groups':dict(collections.Counter(u[k].get('group','unknown') for k in targets&u.keys())),'notInDeveloperCandidate':sorted(targets-cand.keys()),'notInDeveloperUnresolved':sorted(targets-u.keys()),'rows':[{'id':k,'candidate':cand.get(k),'unresolved':u.get(k)} for k in sorted(targets)]}
f=qa/'eye_sources_verified_static.csv'
with f.open(encoding='utf-8-sig',newline='') as h:eyes=list(csv.DictReader(h))
out['eyeSourceReport']={'rows':eyes,'count':len(eyes),'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'statusCounts':dict(collections.Counter(x['status'] for x in eyes))}
out['inputHashes']={n:hashlib.sha256((qa/n).read_bytes()).hexdigest() for n in ('missing_template_candidates.json','unresolved_queue_after_26.json')}
(root/'existing-qa-comparison.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
print(json.dumps({k:v for k,v in out.items() if k not in ('rows','notInDeveloperCandidate','notInDeveloperUnresolved','eyeSourceReport')},indent=2));print('eye source report',len(eyes),out['eyeSourceReport']['statusCounts'])
