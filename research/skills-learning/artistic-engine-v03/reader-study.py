import sys,pathlib,hashlib,time,json
R=pathlib.Path(__file__).resolve().parent
S=R/'upstream-water'
sys.path[:0]=[str(R/'python-libs'),str(S/'scripts')]
import numpy as np
from PIL import Image
from stage import Scene,Camera,plane,box,figure
from aquarelle import Paper,mixture
from scipy import ndimage as ndi
W,H=240,304
def digest(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def savejson(f,r):f.write_text(json.dumps(r,indent=2),encoding='utf-8')
def geom(write=True):
    o=json.loads((R/'figure-options.json').read_text())[2]
    sc=Scene(Camera(o['cam'],o['look'],fov=35),key=o['key'],shadow=.4,soft=12,backdrop=(.66,.71,.70))
    sc.add('floor',plane((0,0,0),(0,1,0)),'#9b8a78',grain=(1,0,0))
    sc.add('wall',box((0,1.5,4.4),(4,1.5,.1)),'#b3b0a1')
    sc.add('bench',box((0,.48,1.05),(.48,.055,.32)),'#776955',grain=(1,0,0))
    for x in (-.34,.34):sc.add('bench-leg'+str(x),box((x,.23,1.05),(.045,.23,.22)),'#776955')
    j=figure(sc,'reader',at=(0,0,1.0),facing=o['facing'],height=1.68,pose='read',seat=.51,top='#6e8b99',bottom='#665c4d',hair='#493c35',hair_style='long',cloth=.75,face=True)
    mid=(j['grip_l']+j['grip_r'])/2
    # Book at the actual grip locations; shallow rectangular cover/pages in pose frame.
    half=max(.075,float(np.linalg.norm(j['grip_l']-j['grip_r']))*.55)
    sc.add('book-cover',box(tuple(mid+np.array([0,.006,0])),(half,.013,.105),rot=(-27,o['facing'],0)),'#554c45')
    sc.add('book-pages',box(tuple(mid+np.array([0,.021,0])),(half*.94,.008,.097),rot=(-27,o['facing'],0)),'#e1d3b6')
    B=sc.render((W,H),res=190)
    if not write:return B
    Image.fromarray(np.uint8(np.clip(B.study,0,1)*255)).save(R/'figure-geometry.png')
    masks={k:v.astype(np.float32) for k,v in B.masks.items()}
    np.savez_compressed(R/'geometry.npz',study=B.study,light=B.light,**{'mask_'+k:v for k,v in masks.items()})
    savejson(R/'geometry.json',{'choice':'C','size':[W,H],'masks':list(masks),'handGrips':[j['grip_l'].tolist(),j['grip_r'].tolist()],'bookHalfWidth':half,'source':'original geometry with pinned stage.py, not a Paint drawing'})
    print('geometry ready',flush=True)
def paint(n,verify=False):
    assert 1<=n<=4
    review=json.loads((R/'geometry-review.json').read_text(encoding='utf-8-sig'))
    assert review['reviewed'] and review['sha256']==digest(R/'figure-geometry.png')
    d=np.load(R/'geometry.npz',allow_pickle=False);p=Paper(W,H,seed=521,grain=.8,tilt=.08)
    masks={k[5:]:d[k] for k in d.files if k.startswith('mask_')}
    def group(prefix):return np.maximum.reduce([v for k,v in masks.items() if k.startswith(prefix)]) if any(k.startswith(prefix) for k in masks) else np.zeros((H,W),np.float32)
    lum=d['study']@np.array([.299,.587,.114],np.float32)
    x,y=p.x,p.y
    def wash(m,c,strength,**kw):
        if float(m.max())>.5:p.wash(m,c,strength=strength,**kw)
    person=group('reader');book=group('book');bench=group('bench');floor=group('floor');wall=group('wall')
    def snap(k,name):
        f=R/f'{k:02d}-{name}.png'
        if k<n or verify:
            temp=R/'check.png';p.save(str(temp));rv=json.loads((R/f'{k:02d}-{name}-review.json').read_text(encoding='utf-8-sig'));assert rv['reviewed'] and rv['sha256']==digest(f)==digest(temp);temp.unlink()
        else:
            assert not f.exists();p.save(str(f));savejson(R/f'{k:02d}-{name}-info.json',{'sha256':digest(f),'stage':name})
    # Stage one: light paper and broken quiet neutral wash. Reserve figure and pages.
    bg=np.clip(1-ndi.gaussian_filter(np.maximum(person,book),1.2)*1.3,0,1)
    p.wet(bg,amount=.72)
    wash(bg*wall,mixture({'cerulean':2,'raw sienna':1}),p.grade(105,.18,.045),wetness=.7,hand=.4,name='wall wash')
    wash(floor,mixture({'raw sienna':2,'burnt sienna':1}),p.grade(90,.12,.27),wetness=.65,hand=.45,name='floor wash')
    p.dry();snap(1,'wash')
    if n==1:return
    # Distinct material families, preserve light paper by dilution not white paint.
    wash(bench,'raw umber',.24,wetness=.56,hand=.3,name='bench')
    wash(group('reader.top'),mixture({'cerulean':2,'ultramarine':1}),.31,wetness=.61,hand=.38,name='blue garment')
    wash(group('reader.bottom'),'raw umber',.29,wetness=.52,hand=.38,name='trousers')
    wash(group('reader.skin'),mixture({'burnt sienna':1,'yellow ochre':2}),.20,wetness=.55,hand=.28,name='skin and hands')
    wash(group('reader.hair'),'burnt umber',.36,wetness=.54,hand=.3,name='hair')
    wash(group('reader.shoes'),'paynes grey',.46,wetness=.52,hand=.25,name='shoes')
    wash(group('book-cover'),'raw umber',.40,wetness=.5,hand=.12,name='cover')
    wash(group('book-pages'),'yellow ochre',.055,wetness=.42,hand=.1,name='pages')
    p.dry();snap(2,'local-colour')
    if n==2:return
    # A shared shadow direction from actual 3D light. Separate hue and strength by material.
    shadow=np.clip((.65-d['light'])*1.7,0,1).astype(np.float32)
    def shade(m,c,amt):
        local=np.clip((.66-lum)*1.5,0,1)
        wash(m,c,np.clip(.04+amt*(.55*shadow+.45*local),0,.8),wetness=.46,hand=.22,name='form shadow')
    shade(group('reader.top'),'ultramarine',.42);shade(group('reader.bottom'),'burnt umber',.39)
    shade(group('reader.skin'),'burnt sienna',.25);shade(group('reader.hair'),'burnt umber',.45)
    shade(group('reader.shoes'),'paynes grey',.41);shade(bench,'burnt umber',.34)
    wash(floor,'paynes grey',np.clip((.50-lum)*1.0,0,.24),wetness=.64,hand=.45,name='cast shadow')
    for k in ('reader.eyes','reader.brows','reader.lips'):
        if k in masks:wash(masks[k],'burnt umber',.4,wetness=.3,hand=.08,name=k)
    p.dry();snap(3,'form')
    if n==3:return
    # Small dry paper marks from actual geometry, chosen after visual review.
    correction=json.loads((R/'correction.json').read_text(encoding='utf-8-sig'))
    assert correction['reviewed']
    for spec in correction['washes']:
        m=group(spec['group']);local=np.clip((spec['threshold']-lum)*spec['scale'],0,spec['max'])
        wash(m,spec['color'],local,wetness=spec['wetness'],hand=.15,name='review correction')
    for spec in correction.get('strokes',[]):
        lines=[[(a/W*(W/H),b/H) for a,b in line] for line in spec['lines']]
        p.stroke(lines,spec['color'],size=spec['size'],strength=spec['strength'],dry=.35,taper=.8,name='review accent')
    p.dry();snap(4,'correction')
    if not verify:savejson(R/'study-result.json',{'status':'PASS','medium':'watercolor','mode':'procedural studio','size':[W,H],'stages':4,'sha256':digest(R/'04-correction.png'),'geometry':'stage.py','artQualified':False})
t=time.perf_counter()
if sys.argv[1]=='geometry':geom()
elif sys.argv[1]=='verify':paint(4,True)
elif sys.argv[1]=='oil':
    from atelier import Painting
    from stage import paint as stage_paint
    from tape import save_tape
    import struct,zlib
    assert not (R/'stage-oil.png').exists()
    B=geom(False);p=Painting(W,H,seed=521,ground=(.56,.52,.45),tape=True)
    stage_paint(p,B,focus='reader',loose=1.35,touches=False)
    p.save(str(R/'stage-oil.png'));save_tape(p,str(R/'stage-oil.tape'),title='Reader study')
    raw=zlib.decompress((R/'stage-oil.tape').read_bytes());assert raw[:4]==b'ATL1'
    n=struct.unpack_from('<I',raw,4)[0];h=json.loads(raw[8:8+n]);assert h['strokes']>0 and h['ops']
    savejson(R/'stage-oil-result.json',{'status':'PASS','seconds':time.perf_counter()-t,'strokes':h['strokes'],'ops':len(h['ops']),'tapeBytes':(R/'stage-oil.tape').stat().st_size,'sha256':digest(R/'stage-oil.png'),'tapeSha256':digest(R/'stage-oil.tape'),'scope':'original stage painter and tape export, not browser playback'})
else:paint(int(sys.argv[1]))
print('SECONDS',time.perf_counter()-t,flush=True)
