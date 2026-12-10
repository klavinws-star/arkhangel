# Research-only isolated execution of exact pure functions from pinned source.
import ast,base64,hashlib,json,pathlib,math,re
from difflib import SequenceMatcher
r=pathlib.Path(__file__).resolve().parent
private=r.parents[3]/'private-design2code-009'
src=private/'visual_score.py';meta=json.loads((private/'inventory.json').read_text(encoding='utf-8'))
raw=src.read_bytes();assert hashlib.sha256(raw).hexdigest()==meta['source_sha256']
source=raw.decode('utf-8')
try:
    ast.parse(source)
    full_parse_error=None
except SyntaxError as e:
    full_parse_error={'type':type(e).__name__,'line':e.lineno,'message':e.msg}
names=['calculate_similarity','calculate_distance_max_1d','calculate_ratio','merge_blocks_wo_check']
funcs=[]
for name in names:
    hit=re.search(r'^def '+name+r'\(',source,re.M)
    assert hit
    end=re.search(r'^def ',source[hit.end():],re.M)
    stop=hit.end()+end.start() if end else len(source)
    part=source[hit.start():stop]
    module=ast.parse(part)
    assert len(module.body)==1 and isinstance(module.body[0],ast.FunctionDef)
    ast.increment_lineno(module,source[:hit.start()].count('\n'))
    funcs.append(module.body[0])
assert len(funcs)==len(names)
namespace={'SequenceMatcher':SequenceMatcher};exec(compile(ast.Module(body=funcs,type_ignores=[]),str(src),'exec'),namespace)
a={'text':'Open document','bbox':(.1,.2,.3,.1),'color':(0,0,0)}
b={'text':'Open document','bbox':(.2,.2,.3,.1),'color':(200,100,50)}
c={'text':'Close project','bbox':(.1,.4,.3,.1),'color':(0,0,0)}
checks=[]
def test(n,cond,value=None):
 checks.append({'name':n,'pass':bool(cond),'value':value})
 print('PASS' if cond else 'FAIL',n,value)
sim=namespace['calculate_similarity'];dist=namespace['calculate_distance_max_1d'];ratio=namespace['calculate_ratio'];merge=namespace['merge_blocks_wo_check']
test('exact text identity despite moved bbox',sim(a,b)==1,sim(a,b))
test('changed text less than identity',sim(a,c)<1,sim(a,c))
test('max axis displacement exact',math.isclose(dist(.2,.3,.3,.5),.2),dist(.2,.3,.3,.5))
test('ratio magnitude symmetric',ratio(2,4)==ratio(4,2)==2,ratio(2,4))
m=merge(a,c)
test('merged text order',m['text']=='Open document Close project',m['text'])
test('merged union bounds',all(math.isclose(x,y) for x,y in zip(m['bbox'],(.1,.2,.3,.3))),m['bbox'])
test('merged average RGB',merge(a,b)['color']==(100,50,25),merge(a,b)['color'])
test('position similarity ignores size at identical centers',dist(.5,.5,.5,.5)==0,1-dist(.5,.5,.5,.5))
out={'scope':'Four exact pure functions extracted via AST from reviewed source; not full pipeline, no CLIP/OCR/assignment/CIEDE2000, no upstream dataset or source redistributed','source':meta,'full_parse_error':full_parse_error,'functions':[{'name':x.name,'line':x.lineno,'end':x.end_lineno,'source_sha256':hashlib.sha256(ast.get_source_segment(raw.decode('utf-8'),x).encode()).hexdigest()} for x in funcs],'checks':checks}
(r/'evidence/design2code-probe.json').write_text(json.dumps(out,indent=2),encoding='utf-8')
assert all(x['pass'] for x in checks)
