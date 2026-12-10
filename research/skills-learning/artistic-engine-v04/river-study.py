import sys, pathlib, json, hashlib, time
R=pathlib.Path(__file__).resolve().parent
S=R.parent/'artistic-engine-v03'
sys.path[:0]=[str(S/'python-libs'),str(S/'upstream-water'/'scripts')]
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ndi
from aquarelle import Paper,mixture,fill,smoothstep
options=[dict(id='A',h=.48,tree=.22,bank=.76,house=.66),dict(id='B',h=.58,tree=.74,bank=.79,house=.36),dict(id='C',h=.52,tree=.24,bank=.84,house=.60)]
def save(f,x): f.write_text(json.dumps(x,indent=2),encoding='utf-8')
def sha(f): return hashlib.sha256(f.read_bytes()).hexdigest()
def thumbnail(o):
    w,h=180,120;im=Image.new('RGB',(w,h),'#d9d9d9');d=ImageDraw.Draw(im);Y=o['h']*h;X=o['tree']*w
    d.polygon([(0,Y),(25,Y-9),(48,Y-16),(78,Y-7),(108,Y-19),(140,Y-10),(w,Y-16),(w,Y+5),(0,Y+5)],fill='#a3a3a3')
    d.rectangle((0,Y+5,w,h),fill='#c4c4c4')
    d.polygon([(0,h),(0,o['bank']*h),(40,o['bank']*h-5),(78,o['bank']*h+4),(115,h)],fill='#777777')
    if X>90:d.polygon([(w,h),(w,Y+11),(X-20,Y+14),(X-35,h)],fill='#777777')
    else:d.polygon([(0,h),(0,Y+9),(X+16,Y+14),(X+29,h)],fill='#777777')
    bx=o['house']*w;d.rectangle((bx-7,Y-5,bx+7,Y+3),fill='#e8e8e8');d.polygon([(bx-9,Y-5),(bx,Y-12),(bx+9,Y-5)],fill='#666666')
    d.line([(X,h*.9),(X-3,h*.61),(X+4,h*.31)],fill='#454545',width=4)
    for dx,dy,rx,ry in [(-14,-4,19,14),(7,-11,21,16),(20,4,16,12),(-6,13,22,12)]:
        d.ellipse((X+dx-rx,h*.36+dy-ry,X+dx+rx,h*.36+dy+ry),fill='#595959')
    return im
if sys.argv[1]=='thumbs':
    sheet=Image.new('RGB',(540,140),'white');d=ImageDraw.Draw(sheet)
    for i,o in enumerate(options):sheet.paste(thumbnail(o),(i*180,0));d.text((i*180+6,123),o['id'],fill='black')
    sheet.save(R/'river-thumbnails.png');save(R/'river-options.json',options);sys.exit()
o=json.loads((R/'river-choice.json').read_text(encoding='utf-8-sig'));assert o['reviewed']
o=next(x for x in options if x['id']==o['choice'])
N=int(sys.argv[1]);W,H=480,320
p=Paper(W,H,seed=182,grain=.68,tilt=.09);x,y=p.x,p.y;u=x/(W/H);rng=np.random.default_rng(182);n=p.noise(.17,3);fine=p.noise(.045,3)
hor=o['h'];tree=o['tree'];bank=o['bank']
# author geometry: winding shore, irregular ridge and clustered tree crown, not imported artwork
ridge=hor-.10-.043*np.sin(7*u+.6)-.024*np.sin(15*u+1.9)-.014*n
far=fill(ridge-y,.005)*fill(y-hor,.004)
shore=hor+.028+.028*np.cos(6*u+.8)
near=fill(y-shore,.004)*fill(hor-.045-y,.003)*smoothstep(.2,.8,np.abs(u-.48)*2)
leftshore=bank-.09*np.exp(-((u-tree)/.24)**2)+.09*u+.009*n
land=fill(leftshore-y,.004)
water=fill(hor-y,.003)*(1-land)
sky=fill(y-hor,.004)
def wash(m,c,s,**kw):p.wash(np.clip(m,0,1),c,strength=s,**kw)
def snap(i,name):
    f=R/f'river-{i:02d}-{name}.png'
    if i<N:
        tmp=R/'river-verify.png';p.save(str(tmp));r=json.loads((R/f'river-{i:02d}-{name}-review.json').read_text(encoding='utf-8-sig'));assert r['reviewed'] and r['sha256']==sha(f)==sha(tmp);tmp.unlink()
    else:
        assert not f.exists();p.save(str(f));save(R/f'river-{i:02d}-{name}-info.json',dict(sha256=sha(f),stage=name))
t=time.perf_counter()
# sky paper lights, pale warm low sky, reflected colour family
p.wet(sky,amount=.79)
cloud=smoothstep(.15,.83,n+.53*np.sin(5.5*u-5*y)-1.5*(y-.23)**2)
wash(sky*(1-cloud),mixture({'cobalt blue':3,'cerulean':1}),p.grade(90,.22,.025),wetness=.77,hand=.35,name='sky')
wash(sky*smoothstep(.26,hor,y),mixture({'naples yellow':3,'raw sienna':.4}),.10,wetness=.58,hand=.3,name='warm haze')
p.dry()
wash(far,mixture({'cobalt blue':2,'burnt sienna':1,'cobalt violet':.5}),p.grade(90,.24,.08),wetness=.64,hand=.34,name='far ridge')
p.dry()
wash(water,mixture({'cerulean':2,'cobalt blue':1,'raw sienna':.25}),p.grade(90,.045,.18),wetness=.67,hand=.3,name='water')
p.dry();snap(1,'atmosphere')
if N==1:sys.exit()
# wooded shore dark mass, pale cottage on opposite shore
wash(near,mixture({'sap green':2,'ultramarine':1,'raw sienna':1}),.29+.05*n,wetness=.68,hand=.45,name='distant shore')
wash(land,mixture({'raw sienna':2,'sap green':1,'yellow ochre':1}),.30+.055*n,wetness=.8,hand=.5,name='near bank')
wash(land*smoothstep(-.25,.65,n+fine*.35),mixture({'sap green':2,'burnt umber':1}),.20,wetness=.7,hand=.55,name='bank green')
p.dry()
# mask for geometry, normalized x/y
def poly(points):
    im=Image.new('L',(W,H));ImageDraw.Draw(im).polygon([(int(a*W),int(b*H)) for a,b in points],fill=255)
    return np.asarray(im,dtype=np.float32)/255
bx=o['house'];by=hor-.015
body=poly([(bx-.039,by-.033),(bx+.029,by-.033),(bx+.029,by+.017),(bx-.039,by+.017)])
roof=poly([(bx-.049,by-.033),(bx-.005,by-.068),(bx+.039,by-.033)])
wash(body,'yellow ochre',.15,wetness=.40,hand=.13,name='cottage wall')
wash(roof,mixture({'burnt sienna':2,'raw umber':1}),.45,wetness=.40,hand=.14,name='roof')
# coherent irregular crown groups, reserve small gaps and soft outer contour
crown=np.zeros((H,W),np.float32)
for cx,cy,rx,ry in [(tree-.075,.32,.115,.104),(tree+.027,.25,.13,.115),(tree+.116,.34,.087,.104),(tree-.018,.41,.13,.09)]:
    d=((u-cx)/rx)**2+((y-cy)/ry)**2
    crown=np.maximum(crown,fill(d-1-.22*n-.14*fine,.10))
p.wet(crown,amount=.70)
wash(crown,mixture({'sap green':3,'raw sienna':2,'ultramarine':.6}),.37+.08*n,wetness=.75,hand=.4,name='crown')
wash(crown*smoothstep(-.5,.65,n+.8*(u-tree)+.3),mixture({'sap green':2,'ultramarine':2,'burnt umber':1}),.36,wetness=.7,hand=.38,name='crown shadow')
p.dry()
def path(lines,color,size,strength,dry=.35):
    p.stroke([[(a*W/H,b) for a,b in L] for L in lines],color,size=size,strength=strength,dry=dry,taper=.8)
trunk=[(tree-.015,.86),(tree-.018,.68),(tree+.004,.50),(tree+.016,.35)]
path([trunk],mixture({'raw umber':2,'burnt sienna':1}),.024,.68,.45)
path([[(tree-.016,.69),(tree-.056,.49),(tree-.11,.35)],[(tree+.002,.53),(tree+.07,.43),(tree+.112,.32)],[(tree+.01,.47),(tree+.035,.36),(tree+.026,.25)]],mixture({'raw umber':2,'ultramarine':1}),.009,.61,.42)
p.dry();snap(2,'masses')
if N==2:sys.exit()
# reviewed, restrained final passes: directional ripples, bark shadow and grasses
review=json.loads((R/'river-02-masses-review.json').read_text(encoding='utf-8-sig'));assert review['reviewed']
# Correct floating cottage and balloon-like crown after inspecting stage 02.
island=poly([(bx-.13,hor+.006),(bx-.075,hor-.012),(bx-.024,hor+.012),(bx+.035,hor+.009),(bx+.11,hor+.027),(bx+.16,hor+.037),(bx+.06,hor+.042),(bx-.08,hor+.036)])
wash(island*(1-body)*(1-roof),mixture({'sap green':2,'raw sienna':2,'ultramarine':.6}),.35,wetness=.51,hand=.35,name='cottage shore correction')
wash(body,'raw sienna',.13,wetness=.41,hand=.12,name='warm cottage wall')
leaf=np.zeros((H,W),np.float32)
for cx,cy,rx,ry in [(tree-.09,.30,.055,.048),(tree+.07,.23,.059,.046),(tree+.10,.35,.055,.054),(tree-.03,.43,.067,.039)]:
    leaf=np.maximum(leaf,fill(((u-cx)/rx)**2+((y-cy)/ry)**2-1-.35*fine,.14))
wash(leaf,mixture({'sap green':2,'raw sienna':2,'ultramarine':.35}),.29,wetness=.69,hand=.48,name='irregular crown groups')
wash(land*np.exp(-((u-tree+.015)/.08)**2-((y-.86)/.022)**2),'raw umber',.32,wetness=.62,hand=.4,name='root contact')
p.dry()
refl=water*smoothstep(hor+.15,hor+.01,y)*np.exp(-((u-bx)/.22)**2)
wash(refl,mixture({'sap green':1,'cobalt blue':2,'burnt sienna':.4}),.15,wetness=.57,hand=.3,name='reflection')
p.dry()
rip=[]
for _ in range(26):
    a=float(rng.uniform(.10,.91));b=float(rng.uniform(hor+.04,.81));length=float(rng.uniform(.025,.10)*(1+(b-hor)*1.5))
    if b< float(np.interp(a,u[0],leftshore[0]))-.01:rip.append([(a-length,b),(a+length,b+.002)])
path(rip,mixture({'cobalt blue':2,'raw umber':1}),.004,.17,.62)
path([[(tree-.006,.84),(tree-.012,.69),(tree+.008,.54)]],'raw umber',.007,.39,.66)
path([[(bx+.009,by-.004),(bx+.009,by+.016)],[(bx-.018,by-.013),(bx-.011,by-.013)]],'burnt umber',.007,.53,.42)
grass=[]
for _ in range(39):
    a=float(np.clip(rng.normal(tree,.14),.005,.98));b=float(np.interp(a,u[0],leftshore[0])+rng.uniform(.01,.07));b=min(.995,b)
    ht=float(rng.uniform(.02,.075));lean=float(rng.uniform(-.02,.04))
    grass.append([(a,b),(a+lean*.4,b-ht*.55),(a+lean,b-ht)])
path(grass,mixture({'sap green':2,'raw umber':1}),.003,.39,.48)
p.dry();snap(3,'accents')
if N==3:
    save(R/'river-result.json',dict(status='PASS',seconds=time.perf_counter()-t,size=[W,H],sha256=sha(R/'river-03-accents.png'),medium='watercolor',artQualified=False))
    sys.exit()
assert N==4
import runpy
m=runpy.run_path(str(R/'aquarelle-materials.py'))
m['water_glints'](p,water*(1-island),hor,focus=.65,strength=.65)
m['crown_planes'](p,crown,tree,[(tree-.085,.29,.06,.05),(tree+.027,.23,.07,.045),(tree-.04,.39,.07,.04)])
m['bank_variation'](p,land,tree)
p.dry();snap(4,'materials')
save(R/'river-materials-result.json',dict(status='PASS',seconds=time.perf_counter()-t,size=[W,H],sha256=sha(R/'river-04-materials.png'),medium='watercolor',artQualified=False))
