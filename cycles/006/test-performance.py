import pathlib,sys,importlib.util,json,csv,hashlib
root=pathlib.Path(__file__).parent
spec=importlib.util.spec_from_file_location('perf',root.parent.parent/'skill/scripts/perf-readback.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
a=m.jfr(root/'jfr-events.json');b=m.gc(root/'fixture-gc.log')
assert a['gcIds'] and b['ids']
assert set(a['gcIds'])==set(b['ids']),(a['gcIds'],b['ids'])
assert a['pauseMs']['samples']==b['pauseMs']['samples']
assert a['pauseMs']['meanMs']>0 and b['pauseMs']['meanMs']>0
f=root/'synthetic-frames.csv'
with f.open('w',newline='',encoding='utf8') as h:
    w=csv.writer(h);w.writerow(['ProcessID','SwapChainAddress','MsBetweenPresents']);w.writerows([[111,'abc',10]]*99+[[111,'abc',100],[222,'abc',500],[111,'def',600],[111,'abc','NA']])
c=m.frames(f,111,'abc')
assert c['samples']==100 and c['invalidRows']==1
assert c['onePercentLow']==10
assert abs(c['fpsPresents']-1000/10.9)<1e-8
try:m.frames(f,999,'abc')
except ValueError:pass
else:raise AssertionError('missing selected stream must fail')
out={'status':'PASS','assertions':8,'jfr':a,'gc':b,'meanPauseDifferenceMs':b['pauseMs']['meanMs']-a['pauseMs']['meanMs'],'framesSynthetic':c,'scope':'real isolated JVM JFR and GC data, synthetic PresentMon CSV, no Minecraft FPS/MSPT','hashes':{n:hashlib.sha256((root/n).read_bytes()).hexdigest() for n in ('fixture.jfr','fixture-gc.log','jfr-events.json','synthetic-frames.csv')}}
(root/'performance-results.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps({'assertions':8,'gc':b,'framesSynthetic':c}))
