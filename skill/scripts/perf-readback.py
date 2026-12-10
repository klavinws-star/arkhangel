import argparse,json,csv,math,re,statistics,pathlib,collections
def stats(a):
    if not a or any(not math.isfinite(x) or x<=0 for x in a):raise ValueError('positive finite durations required')
    s=sorted(a);q=lambda p:s[math.ceil(len(s)*p)-1]
    return {'samples':len(a),'meanMs':statistics.mean(a),'p50Ms':q(.5),'p95Ms':q(.95),'p99Ms':q(.99),'maxMs':s[-1]}
def frames(file,pid,swapchain):
    with open(file,encoding='utf-8-sig',newline='') as f:
        rows=csv.DictReader(f);required={'ProcessID','SwapChainAddress','MsBetweenPresents'}
        if not required<=set(rows.fieldnames or []):raise ValueError('expected PresentMon v1 metric columns')
        a=[];skipped=0
        for r in rows:
            if r['ProcessID']!=str(pid) or r['SwapChainAddress']!=swapchain:continue
            try:
                v=float(r['MsBetweenPresents'])
                if not math.isfinite(v) or v<=0:raise ValueError()
                a.append(v)
            except ValueError:skipped+=1
    s=stats(a);s['fpsPresents']=1000/s['meanMs'];s['onePercentLow']=1000/statistics.mean(sorted(a,reverse=True)[:math.ceil(len(a)*.01)]);s['invalidRows']=skipped
    return s
def jfr(file):
    events=json.loads(pathlib.Path(file).read_text(encoding='utf8'))['recording']['events']
    def duration(v):
        m=re.fullmatch(r'PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?',v)
        if not m or not any(m.groups()):raise ValueError('duration '+v)
        return (int(m[1] or 0)*3600+int(m[2] or 0)*60+float(m[3] or 0))*1000
    pauses=[duration(e['values']['duration']) for e in events if e['type']=='jdk.GCPhasePause']
    collections_=[e for e in events if e['type']=='jdk.GarbageCollection'];heaps=[e['values'] for e in events if e['type']=='jdk.GCHeapSummary']
    return {'eventCounts':dict(collections.Counter(e['type'] for e in events)),'pauseMs':stats(pauses) if pauses else None,'gcIds':sorted({e['values']['gcId'] for e in collections_}),'beforeHeapBytes':[e['heapUsed'] for e in heaps if e['when']=='Before GC'],'afterHeapBytes':[e['heapUsed'] for e in heaps if e['when']=='After GC']}
def gc(file):
    a=[];ids=[]
    for line in pathlib.Path(file).read_text(encoding='utf8').splitlines():
        # summary records only, not phase details/start records
        m=re.search(r'\[gc\s*\]\s+GC\((\d+)\) Pause .+? ([0-9.]+)ms$',line)
        if m:ids.append(int(m[1]));a.append(float(m[2]))
    return {'ids':ids,'pauseMs':stats(a) if a else None}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('kind',choices=['frames','jfr','gc']);p.add_argument('file');p.add_argument('--pid');p.add_argument('--swapchain');a=p.parse_args()
    if a.kind=='frames':
        if not a.pid or not a.swapchain:p.error('frames requires --pid and --swapchain')
        r=frames(a.file,a.pid,a.swapchain)
    else:r={'jfr':jfr,'gc':gc}[a.kind](a.file)
    print(json.dumps(r,indent=2))
