"""Original interior study, original Stage and Atelier engines.
No raster import; the colour study is an authored geometric guide for strokes.
"""
import sys,pathlib,json,hashlib,time,math
R=pathlib.Path(__file__).resolve().parent
S=R.parent/'artistic-engine-v03'
sys.path[:0]=[str(S/'python-libs'),str(S/'upstream-water'/'scripts')]
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ndi
from stage import Scene,Camera,box,plane,lathe,paint,masses
from atelier import Painting
from tape import save_tape
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(p,x):p.write_text(json.dumps(x,indent=2),encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for n,h in [('stage.py','cf2aa0a0097701994b69b12f47fd4115fb159f90'),('atelier.py','94554fcf88682436544a13c8f0afbabc972ac159')]:
 b=(S/'upstream-water'/'scripts'/n).read_bytes();assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==h
OPTIONS=[
 dict(id='A',pos=(-.78,1.48,-4.1),look=(0,1.28,1.8),fov=38,door=-.68,chair=1.03,depth=.42),
 dict(id='B',pos=(.30,1.50,-4.0),look=(-.13,1.30,1.8),fov=35,door=-.82,chair=.96,depth=.20),
 dict(id='C',pos=(1.03,1.42,-3.9),look=(-.20,1.25,1.8),fov=38,door=.15,chair=-1.05,depth=.46)]
def model(o,W,H,res):
 sc=Scene(Camera(o['pos'],o['look'],fov=o['fov']),key=(-.65,.77,-.32),key_color=(1,.92,.78),sky=(.48,.53,.61),bounce=(.48,.41,.33),shadow=.43,soft=13,backdrop=(.35,.37,.36))
 def B(n,c,h,col,**kw):sc.add(n,box(c,h,r=kw.pop('r',0)),col,**kw)
 d=o['door'];z=2.0;L=-2.65;U=2.65;hh=.57;top=2.23;ceiling=3.85
 B('wall.left',((L+d-hh)/2,1.56,z),((d-hh-L)/2,ceiling/2,.10),'#8f9186',importance=.45)
 B('wall.right',((d+hh+U)/2,1.56,z),((U-d-hh)/2,ceiling/2,.10),'#8f9186',importance=.45)
 B('wall.header',(d,(top+ceiling)/2,z),(hh,(ceiling-top)/2,.10),'#8f9186',importance=.45)
 B('side.left',(L,ceiling/2,.9),(.10,ceiling/2,3.8),'#797e77',importance=.4)
 B('side.right',(U,ceiling/2,.9),(.10,ceiling/2,3.8),'#a2a094',importance=.4)
 sc.add('floor',plane((0,0,0),(0,1,0)),'#6b6154',grain=(0,0,1),importance=.4)
 # Low skirting and dado rails follow the actual wall, leave doorway clear.
 for side,lo,hi in [('l',L,d-hh),('r',d+hh,U)]:
  for i,(y,h,col) in enumerate([(.095,.095,'#777c72'),(.88,.026,'#b3b0a1')]):
   B('trim.'+side+str(i),((lo+hi)/2,y,1.86),((hi-lo)/2,h,.026),col,importance=.55)
 for x in (d-hh-.035,d+hh+.035):
  B('doorframe.'+str(x),(x,top/2,1.85),(.067,top/2,.055),'#bdb9a4',r=.008)
 B('doorframe.top',(d,top+.035,1.85),(hh+.10,.075,.055),'#bdb9a4',r=.008)
 # Doorway looks into a distinct room with a lit window on the rear wall.
 B('far.wall',(d,1.65,4.55),(2.10,1.65,.10),'#ada99a',importance=.55)
 B('far.left',(d-1.42,1.5,3.4),(.08,1.5,1.1),'#777a71')
 B('far.right',(d+1.42,1.5,3.4),(.08,1.5,1.1),'#858779')
 wx=d+.22;wy=1.66
 B('window.light',(wx,wy,4.40),(.37,.69,.018),'#ede1b5',importance=1.3,shadow=False)
 for i,x in enumerate([wx-.40,wx,wx+.40]):B('window.v'+str(i),(x,wy,4.35),(.027,.74,.03),'#a5a18e',importance=.8)
 for i,y in enumerate([wy-.72,wy-.02,wy+.72]):B('window.h'+str(i),(wx,y,4.35),(.43,.025,.03),'#a5a18e',importance=.8)
 B('window.sill',(wx,wy-.76,4.31),(.48,.04,.10),'#c8c0aa')
 # Door leaf open into near room. Rotation about hinge is explicit, lower edge above floor.
 angle=78 if d<0 else -78;hinge=d-hh if d<0 else d+hh
 length=1.03;sgn=1 if d<0 else -1;cx=hinge+sgn*length*.5*math.cos(math.radians(angle));cz=1.93-sgn*length*.5*math.sin(math.radians(angle))
 sc.add('door.leaf',box((cx,1.10,cz),(length*.5,1.07,.037),rot=(0,angle,0),r=.012),'#72796e',importance=.8)
 # Chair made of actual joined solids. Its four legs meet floor and seat.
 x=o['chair'];zz=.75+o['depth'];wood='#51463a'
 for i,dx in enumerate([-.235,.235]):
  for j,dz in enumerate([-.205,.205]):
   B('chair.leg'+str(i)+str(j),(x+dx,.235,zz+dz),(.028,.235,.028),wood,r=.006)
 B('chair.seat',(x,.49,zz),(.29,.048,.265),'#827f69',r=.02)
 for i,dx in enumerate([-.235,.235]):B('chair.back'+str(i),(x+dx,.83,zz+.205),(.032,.35,.035),wood,r=.006)
 B('chair.top',(x,1.15,zz+.205),(.27,.055,.043),wood,r=.012)
 B('chair.rail',(x,.91,zz+.205),(.235,.035,.025),wood,r=.008)
 B('chair.lower',(x,.30,zz+.205),(.235,.022,.025),wood)
 # Small folded ochre book lying on seat, a warm local accent.
 B('book.cover',(x-.06,.557,zz-.025),(.115,.021,.085),'#a4774d',r=.004)
 B('book.pages',(x-.06,.557,zz-.113),(.105,.014,.006),'#cfc0a4')
 return sc.render((W,H),res=res)
def im(B):return Image.fromarray(np.uint8(np.clip(B.study,0,1)*255),'RGB')
def direction(B,o):
 # Artistic value design in broad masses, not RGB copying. Window is the luminous anchor.
 st=B.study.copy();H,W=B.H,B.W
 yy,xx=np.mgrid[0:H,0:W];u=xx/W;v=yy/H
 near=np.maximum.reduce([B.group('wall'),B.group('side'),B.group('trim'),B.group('door')])
 floor=B.group('floor');far=B.group('far');window=B.group('window.light')
 # Cool quiet foreground, warm distance; unify groups within a controlled value range.
 st=st*(1-.15*near[:,:,None]);st+=near[:,:,None]*np.array([.008,.016,.018],np.float32)
 st=st*(1-.10*floor[:,:,None])
 st+=far[:,:,None]*np.array([.085,.067,.034],np.float32)
 st=st*(1-window[:,:,None]*.72)+window[:,:,None]*.72*np.array([.94,.88,.72],np.float32)
 # Authored light patch follows depth and vanishing direction; painterly design not ray-traced light.
 # Projected broad trapezoid on foreground floor, bounded by actual floor mask.
 from PIL import ImageDraw
 p=Image.new('L',(W,H));ImageDraw.Draw(p).polygon([(int(a*W),int(b*H)) for a,b in [(0.32,.68),(.48,.68),(.72,.99),(.44,.99)]],fill=255)
 light=ndi.gaussian_filter(np.asarray(p,dtype=np.float32)/255,1.7)*floor
 st+=light[:,:,None]*np.array([.22,.19,.12],np.float32)
 return np.clip(st,0,1).astype(np.float32),light
def get(o,W,H,res):
 B=model(o,W,H,res);st,light=direction(B,o);return B,st,light
cmd=sys.argv[1]
if cmd=='thumbs':
 sheet=Image.new('RGB',(600,170),'white');d=ImageDraw.Draw(sheet)
 for i,o in enumerate(OPTIONS):
  B,st,_=get(o,200,150,112);pic=Image.fromarray(np.uint8(st*255));pic.save(R/('thumb-'+o['id']+'.png'));sheet.paste(pic,(200*i,0));d.text((200*i+4,153),o['id'],fill='black')
 sheet.save(R/'thumbnails.png');save(R/'options.json',OPTIONS);sys.exit()
c=read(R/'choice.json');assert c['reviewed'] and c['sha256']==sha(R/'thumbnails.png')
o=next(a for a in OPTIONS if a['id']==c['choice'])
W,H=480,360
B,st,light=get(o,W,H,210)
if cmd=='geometry':
 assert not (R/'geometry.png').exists()
 im(B).save(R/'geometry.png');Image.fromarray(np.uint8(st*255)).save(R/'value-plan.png')
 save(R/'geometry-info.json',dict(geometrySha=sha(R/'geometry.png'),valueSha=sha(R/'value-plan.png'),lightNote='authored broad floor light, not physical raytrace',size=[W,H]));sys.exit()
g=read(R/'geometry-review.json');assert g['reviewed'] and g['geometrySha']==sha(R/'geometry.png') and g['valueSha']==sha(R/'value-plan.png')
assert np.array_equal(np.uint8(st*255),np.array(Image.open(R/'value-plan.png')))
n=int(cmd);assert 1<=n<=3
t=time.perf_counter()
p=Painting(W,H,seed=217,ground=(.43,.44,.40),tape=True)
def snap(i,name):
 f=R/f'{i:02d}-{name}.png'
 if i<n:
  tmp=R/'verify.png';p.save(str(tmp));rv=read(R/f'{i:02d}-{name}-review.json');assert rv['reviewed'] and rv['sha256']==sha(f)==sha(tmp);tmp.unlink()
 else:
  assert not f.exists();p.save(str(f));save(R/f'{i:02d}-{name}-info.json',dict(sha256=sha(f),stage=name))
# Restrained background and selective edges: coarse planes, not fine strokes everywhere.
plan=masses(p,B,focus='window',loose=1.45)
for m in plan:
 if m['name'].startswith(('wall','side','floor','far')):
  m['sizes']=(.078,.033);m['tol']=.075;m['ctol']=.16;m['hue']=.016;m['jitter']=.035
  if m['name'].startswith(('wall','side','far')):m['flow']=90.
 if m['name'].startswith('chair'):
  m['sizes']=tuple(m['sizes'][:3]);m['hue']=.018
paint(p,B,study=st,plan=plan,focus='window',loose=1.45,touches=False,highlights=False)
snap(1,'masses')
if n==1:sys.exit()
# Directional plane strokes on light patch, restrained warm window and supporting trim.
p.dry(.55)
# Observed defect: background was too active; unify broad wall planes before focal detail.
wall=B.group('wall');quiet=ndi.gaussian_filter(st,(2.8,2.8,0))
p.strokes(wall,quiet,flow=90,size=.053,length=5.0,pickup=.32,opacity=.56,load=.78,ctol=.20,refine=.065,hue=.006,jitter=.018,soft=.19,thickness=.5,name='quiet wall glaze')
light=ndi.gaussian_filter(light,2.1)*B.group('floor')
p.strokes(light,st,flow=90,size=.016,length=3.1,pickup=.26,opacity=.84,load=.9,ctol=.12,refine=.10,hue=.012,name='floor light')
m=np.maximum(B.group('window'),B.group('doorframe'))
p.strokes(m,st,flow=B.flow,size=.007,length=3,pickup=.18,opacity=.93,refine=.1,ctol=.11,hue=.008,name='selected light edges')
snap(2,'light')
if n==2:sys.exit()
# Only the pre-reviewed correction gets a final local pass.
rv=read(R/'correction.json');assert rv['reviewed']
for item in rv['passes']:
 mask=B.group(item['group']);col=np.clip(st+np.array(item['shift'],np.float32),0,1)
 p.strokes(mask,col,flow=item.get('flow',B.flow),size=item['size'],length=item['length'],pickup=.20,opacity=item['opacity'],refine=item.get('refine'),density=item.get('density',1.),clip=.94,overshoot=0,ctol=.12,hue=.007,jitter=.015,soft=item.get('soft',.1),name='review correction')
p.dry(.5);snap(3,'finish');save_tape(p,str(R/'finish.tape'),title='A room in the evening')
save(R/'result.json',dict(status='PASS',seconds=time.perf_counter()-t,size=[W,H],sha256=sha(R/'03-finish.png'),artQualified=False,route='atelier',mode='procedural-studio'))
