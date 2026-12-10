import pathlib,json,hashlib,math,zipfile,collections
root=pathlib.Path(__file__).parent
qa=pathlib.Path(r'D:\MinecraftColony_1211\development\Kingdoms-Git\v11\rc5_qa_20261209_234358\progression_qa')
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA')
report=qa/'eye_balance_report_05.json';raw=report.read_bytes();r=json.loads(raw)
old=json.loads((root.parent/'006/existing-qa-comparison.json').read_text(encoding='utf8'))['eyeSourceReport']['rows']
mapping={'endrem:undead_soul':'endrem:undead_eye','endrem:witch_pupil':'endrem:witch_eye'}
changes={mapping.get(x['item'],x['item']):x for x in r['rows']}
probs={x['eye_id']:float(x['primary_probability_per_eligible_attempt']) for x in old if x['primary_probability_per_eligible_attempt']}
assert len(probs)==15 and len(changes)==5
for k,v in changes.items():assert abs(probs[k]-v['oldChance'])<1e-12
def dist(ps):
    d=[1.]
    for p in ps:
        nd=[0.]*(len(d)+1)
        for i,v in enumerate(d):nd[i]+=v*(1-p);nd[i+1]+=v*p
        d=nd
    return d
def chance(ps,n):
    d=dist([1-(1-p)**n for p in ps]);return sum(d[12:]),sum(d)
assert dist([1,1,0])==[0,0,1,0]
assert abs(dist([.5,.5])[1]-.5)<1e-12
candidate={k:changes[k]['newChance'] if k in changes else v for k,v in probs.items()}
scenarios=[]
for n in (1,3,5,10,20):
    a,sa=chance(probs.values(),n);b,sb=chance(candidate.values(),n)
    assert abs(sa-1)<1e-12 and abs(sb-1)<1e-12 and b>=a
    scenarios.append({'eligibleAttemptsPerSource':n,'old':a,'candidate':b})
# installed source comparison; no assumption of effective pack order
sources=[]
for x in r['rows']:
    entry=x['file'];variants=[]
    for name in x['origins']:
        if name=='kubejs':
            f=base/'kubejs'/entry
            if not f.is_file():continue
            data=f.read_bytes()
        else:
            f=base/'mods'/name
            if not f.is_file():continue
            with zipfile.ZipFile(f) as z:data=z.read(entry)
        doc=json.loads(data);pool=[v for v in doc['pools'] if v.get('name')=='eye_pool']
        observed=None
        if len(pool)==1 and len(pool[0]['entries'])==2:
            es=pool[0]['entries'];i=next((v for v in es if v.get('name')==x['item']),None)
            if i and all(isinstance(e.get('weight'),int) for e in es):observed=i['weight']/sum(e['weight'] for e in es)
        variants.append({'source':name,'sha256':hashlib.sha256(data).hexdigest(),'rawWeightRatio':observed})
    sources.append({'entry':entry,'item':x['item'],'old':x['oldChance'],'candidate':x['newChance'],'variants':variants})
out={'assertions':13,'reportSHA256':hashlib.sha256(raw).hexdigest(),'candidateStatus':r['status'],'scenarios':scenarios,'sourceComparison':sources,'scope':'conditional independent Bernoulli attempts for 15 distinct eyes, no exotic eye; assumes all 15 sources, trade offer and craft ingredients already available, not a practical probability or route; candidate not installed; raw ratios not effective loot'}
(root/'eye-scenario-results.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(json.dumps({'scenarios':scenarios,'sources':sources,'assertions':13}))
