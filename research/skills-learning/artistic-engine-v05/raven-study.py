import sys,pathlib,json,hashlib,time
R=pathlib.Path(__file__).resolve().parent
S=R.parent/'artistic-engine-v03'
sys.path[:0]=[str(R/'upstream'),str(R/'python-libs'),str(S/'python-libs'),str(S/'upstream-water'/'scripts')]
import numpy as np
from PIL import Image,ImageDraw
from fusain import Sheet,tube,oval,completion,blur,F32
W,H=360,300
def save(f,x): f.write_text(json.dumps(x,indent=2),encoding='utf-8')
def sha(f): return hashlib.sha256(f.read_bytes()).hexdigest()
pins={'fusain.py':'e4a19589b29a931c7f8568222267b113305745c1'}
for n,h in pins.items():
 b=(R/'upstream'/n).read_bytes()
 assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==h,n
# Original construction, anatomical proportions inferred from multiple viewed references.
head=[(.35,.29),(.37,.23),(.43,.18),(.50,.18),(.56,.22),(.59,.30),(.56,.38),(.48,.41),(.39,.36)]
beak=[(.38,.25),(.30,.25),(.23,.275),(.185,.319),(.20,.328),(.28,.311),(.36,.314),(.40,.295)]
neck=[(.43,.30),(.54,.27),(.61,.35),(.71,.42),(.67,.52),(.54,.56),(.43,.48),(.37,.38)]
body=[(.51,.36),(.61,.35),(.75,.39),(.88,.49),(.91,.58),(.85,.67),(.73,.71),(.59,.67),(.49,.58),(.45,.46)]
wing=[(.56,.40),(.67,.38),(.80,.43),(.91,.53),(.93,.63),(.82,.66),(.69,.61),(.60,.54),(.54,.48)]
tail=[(.78,.57),(.89,.59),(.99,.74),(1.06,.82),(1.02,.85),(.90,.77),(.79,.69)]
branch=[(.04,.84),(.23,.80),(.47,.81),(.66,.79),(.91,.77),(1.16,.72)]
opts=[dict(id='A',scale=.82,dx=.05,dy=.05),dict(id='B',scale=.94,dx=.01,dy=-.01),dict(id='C',scale=.87,dx=.13,dy=.02)]
def tf(q,o):return (q[0]*o['scale']+o['dx'],q[1]*o['scale']+o['dy'])
def thumb(o):
 im=Image.new('RGB',(180,150),'#dedad0');d=ImageDraw.Draw(im)
 P=lambda pts:[tuple(round(t*150) for t in tf(q,o)) for q in pts]
 d.line(P(branch),fill='#77746b',width=7)
 for pts,c in [(tail,'#494c4e'),(body,'#3e4143'),(neck,'#4e5053'),(head,'#424447'),(beak,'#313235'),(wing,'#65686c')]:d.polygon(P(pts),fill=c)
 for x in [.65,.73]:d.line(P([(x,.67),(x-.035,.74),(x-.025,.805)]),fill='#3a3b3d',width=2)
 d.line(P([(.62,.805),(.58,.814),(.56,.827)]),fill='#3a3b3d',width=2)
 return im
if sys.argv[1]=='thumbs':
 sheet=Image.new('RGB',(540,170),'white');d=ImageDraw.Draw(sheet)
 for i,o in enumerate(opts):sheet.paste(thumb(o),(180*i,0));d.text((180*i+7,155),o['id'],fill='black')
 sheet.save(R/'raven-thumbnails.png');save(R/'raven-options.json',opts);sys.exit()
o=json.loads((R/'raven-choice.json').read_text(encoding='utf-8-sig'))
assert o['reviewed'];o=next(a for a in opts if a['id']==o['choice'])
N=int(sys.argv[1]);medium=sys.argv[2] if len(sys.argv)>2 else 'charcoal'
assert medium in ('charcoal','graphite')
s=Sheet(W,H,seed=421,paper='grey' if medium=='charcoal' else 'ingres',stick='vine' if medium=='charcoal' else 'graphite',tooth=1.0 if medium=='charcoal' else .74)
P=lambda q:tf(q,o);Ps=lambda q:[P(a) for a in q]
sc=o['scale']
fin=completion(s,*P((.54,.41)),.65,.62,soft=.4,ragged=.35)
def mass(poly,v,**kw):
 kw.setdefault('fade',fin);kw.setdefault('model',.5);kw.setdefault('rub',.73);kw.setdefault('stroke',.018*sc);kw.setdefault('grain',.15)
 if isinstance(kw.get('flow'),list):kw['flow']=[(*P((a,b)),c) for a,b,c in kw['flow']]
 return s.mass(Ps(poly),v,**kw)
def line(pts,pressure=.9,width=.003,**kw):
 s.stroke([Ps(q) for q in pts],pressure=pressure,width=width*sc,**kw)
def lift(pts,width=.003,amount=.5):s.lift([Ps(q) for q in pts],width=width*sc,amount=amount)
def shaft(a,b,bend=.015):
 a=np.array(a);b=np.array(b);d=b-a;n=np.array([-d[1],d[0]])/(np.linalg.norm(d)+1e-8)
 return Ps([tuple(a+t*d+bend*np.sin(np.pi*t)*n) for t in np.linspace(0,1,6)])
def feather(a,b,width,v,edge=.38):
 s.feather(shaft(a,b),vanes=(width*.40*sc,width*.60*sc),value=v,barb=46,light_edge=edge,fade=fin,stroke=.0045*sc,crease=.3,sheen=.08)
def snap(i,name):
 f=R/f'{medium}-{i:02d}-{name}.png'
 if i<N:
  temp=R/f'{medium}-verify.png';s.save(str(temp));rv=json.loads((R/f'{medium}-{i:02d}-{name}-review.json').read_text(encoding='utf-8-sig'));assert rv['reviewed'] and rv['sha256']==sha(f)==sha(temp);temp.unlink()
 else:
  assert not f.exists();s.save(str(f));save(R/f'{medium}-{i:02d}-{name}-info.json',dict(sha256=sha(f),stage=name))
t=time.perf_counter()
# Branch, tail, far leg, body and neck/head masses. No texture before silhouette.
br=s.mass(tube(Ps(branch),[r*sc for r in [.022,.033,.031,.028,.021,.009]]),.48,model=.5,flow=-7,smooth=False,stroke=.018*sc,grain=.2,rub=.6,fade=fin,name='branch')
for i in range(5):
 q=i/4;feather((.78+.015*q,.60+.02*q),(.97+.08*q,.80+.035*q),.033,.80,.24)
def foot(x,far=False):
 pts=[(x,.65),(x-.03,.73),(x-.025,.79)]
 s.mass(tube(Ps(pts),[.012*sc,.007*sc,.006*sc]),.78 if far else .86,model=.35,flow=90,smooth=False,stroke=.007*sc,fade=fin,name='leg')
 r=np.array(pts[-1])
 for dx,dy in [(-.058,.019),(-.040,.033),(.035,.013)]:
  e=r+np.array([dx,dy]);m=r+(e-r)*.57+np.array([0,-.006])
  line([[tuple(r),tuple(m),tuple(e),tuple(e+np.array([-.002,.008]))]],.95,.005,taper=.48)
foot(.73,True)
bd=mass(body,.76,flow=[(.54,.45,60),(.7,.47,35),(.76,.64,20)],pools=[(*P((.64,.42)),.10*sc,.038*sc,-.30,20),(*P((.68,.64)),.10*sc,.04*sc,.18)],name='body')
nk=mass(neck,.79,join=bd,flow=[(.45,.35,90),(.49,.46,60),(.60,.46,35)],name='neck')
hd=mass(head,.79,join=nk,flow=[(.43,.21,5),(.48,.27,20),(.54,.33,70)],pools=[(*P((.45,.21)),.055*sc,.025*sc,-.24,15)],name='head')
if medium=='charcoal':s.set_stick('compressed')
bk=mass(beak,.93,model=.35,flow=0,grain=0,rub=.5,stroke=.009*sc,name='beak')
if medium=='charcoal':s.set_stick('vine')
wm=mass(wing,.73,join=bd,flow=[(.62,.43,25),(.76,.47,32),(.84,.59,28)],pools=[(*P((.67,.43)),.11*sc,.033*sc,-.25,28)],name='folded wing')
foot(.64)
snap(1,'masses')
if N==1:sys.exit()
# Long primaries beneath secondaries, upper coverts overlap roots.
for i in range(6):
 q=i/5;feather((.69+.018*q,.47+.019*q),(.90+.016*q,.62+.016*q),.026,.84,.35)
for i in range(5):
 q=i/4;feather((.60+.026*q,.46+.01*q),(.75+.033*q,.56+.013*q),.034,.76,.35)
for row in range(2):
 for i in range(5):
  q=i/4;feather((.58+.037*q+.012*row,.405+.04*row+.023*q),(.65+.041*q+.012*row,.463+.045*row+.026*q),.025,.69+.05*row,.33)
bd.tufts(75,length=.021*sc,curl=.18,width=.0018*sc,pressure=.8,bunch=3,light=.10,fringe=.13,grow=(.7,.7),seed=3)
nk.tufts(52,length=.026*sc,curl=.22,width=.0018*sc,pressure=.89,bunch=3,light=.06,fringe=.18,grow=(.15,1),seed=5)
hd.tufts(28,length=.012*sc,curl=.2,width=.0015*sc,pressure=.85,bunch=3,light=.06,fringe=.06,grow=(1,.2),seed=9)
snap(2,'feathers')
if N==2:sys.exit()
# Review-driven correction: keep connected shoulder and throat, not isolated stripes.
def local(part,pt,rx,ry,amt):
 cx,cy=P(pt);q=np.exp(-(((s.x-cx)/(rx*sc))**2+((s.y-cy)/(ry*sc))**2)).astype(F32)
 s.erase(q*part.mask,amount=amt)
local(wm,(.66,.47),.13,.052,.44)
local(nk,(.44,.40),.045,.074,.43)
local(hd,(.46,.22),.071,.035,.23)
# Wedge tail is behind the breast but in front of the branch where they cross.
mt=mass([(.82,.61),(.89,.64),(.94,.73),(1.05,.82),(1.005,.845),(.94,.79),(.86,.70)],.76,model=.35,flow=42,stroke=.011*sc,grain=.1,rub=.7,name='tail wedge')
lift([[ (.885,.685),(.94,.753),(1.02,.824)],[(.875,.697),(.925,.765),(.993,.822)]],.0025,.38)
# Focus at eye and bill, edges only where shadow finds the form.
if medium=='charcoal':s.set_stick('compressed')
s.eye(P((.395,.255)),.012*sc,.011*sc,iris=.88,pupil=(.63,.65),lid=.76,flecks=0,catch=(-.25,-.35),fade=1.0)
line([[ (.19,.321),(.28,.302),(.37,.301)]],1.05,.0027,taper=.4)
lift([[ (.226,.288),(.29,.268),(.35,.267)]],.0035,.55)
lift([[ (.213,.321),(.28,.313),(.35,.314)]],.002,.42)
for part in (bk,hd,wm):part.edge(pressure=.85,width=.0025*sc,lost=.42)
if medium=='charcoal':s.set_stick('vine')
line([[ (.625,.784),(.65,.778),(.677,.773)],[(.70,.774),(.724,.77)]],.6,.0025,taper=.65)
lift([[ (.16,.814),(.31,.801),(.43,.806)],[(.79,.766),(.91,.751),(1.04,.739)]],.005,.42)
snap(3,'accents')
save(R/f'{medium}-result.json',dict(status='PASS',seconds=time.perf_counter()-t,size=[W,H],sha256=sha(R/f'{medium}-03-accents.png'),medium=medium,artQualified=False))
