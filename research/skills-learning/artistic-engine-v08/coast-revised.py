"""Original Japanese-print-inspired watercolour, using pinned Aquarelle.
Masks specify authored geometry, not an imported image or final raster.
"""
import sys,pathlib,json,hashlib,time
R=pathlib.Path(__file__).resolve().parent
S=R.parent/'artistic-engine-v03'
sys.path[:0]=[str(S/'python-libs'),str(S/'upstream-water'/'scripts')]
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ndi
from aquarelle import Paper,mixture,smoothstep
b=(S/'upstream-water/scripts/aquarelle.py').read_bytes()
assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()=='0fb78d904c4c01f0ad38ac9c2388f05b837771a7'
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(p,x):p.write_text(json.dumps(x,indent=2),encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
options=[dict(id='A',h=.48,moon=(.72,.23),boat=(.65,.71),scale=.87,cliff='left'),dict(id='B',h=.56,moon=(.70,.22),boat=(.61,.76),scale=1.04,cliff='left'),dict(id='C',h=.40,moon=(.26,.17),boat=(.35,.67),scale=.94,cliff='right')]
# Normalized shape geometry; cliff strata point toward the sea.
cliff=[(0,.29),(.10,.31),(.16,.35),(.19,.42),(.26,.45),(.28,.50),(.23,.54),(.31,.59),(.29,.64),(.18,.69),(.12,.75),(0,.80)]
hull=[(-.153,.008),(-.109,.021),(.045,.018),(.142,-.010),(.101,.044),(.018,.064),(-.082,.054),(-.129,.032)]
sail=[(-.015,-.24),(-.042,-.205),(-.088,-.13),(-.121,-.055),(-.112,-.023),(-.067,-.01),(.018,-.015),(.065,-.044),(.044,-.102),(.021,-.177),(-.015,-.24)]
def cp(o,a):return [(x if o['cliff']=='left' else 1-x,y) for x,y in a]
def bp(o,a):return [(o['boat'][0]+x*o['scale'],o['boat'][1]+y*o['scale']) for x,y in a]
def thumbnail(o):
 w,h=135,180;im=Image.new('RGB',(w,h),'#263e59');d=ImageDraw.Draw(im);P=lambda a:[(int(x*w),int(y*h)) for x,y in a]
 for i in range(90):
  k=i/90;d.line([(0,int(k*o['h']*h)),(w,int(k*o['h']*h))],fill=tuple(int(a+(b-a)*k) for a,b in zip((28,50,73),(194,191,166))),width=2)
 d.rectangle((0,int(o['h']*h),w,h),fill='#577d88')
 x,y=o['moon'];r=.046*h;d.ellipse((x*w-r,y*h-r,x*w+r,y*h+r),fill='#f2dfb6')
 d.polygon(P([(0,o['h']-.04),(.16,o['h']-.08),(.30,o['h']-.03),(.42,o['h']-.05),(.58,o['h']-.015),(1,o['h']-.045),(1,o['h']+.012),(0,o['h']+.012)]),fill='#627681')
 d.polygon(P(cp(o,cliff+[(0,.29)])),fill='#253c44')
 d.polygon(P(bp(o,sail)),fill='#dcc5a1');d.polygon(P(bp(o,hull)),fill='#26393f')
 d.line(P(bp(o,[(-.015,-.255),(-.015,.026)])),fill='#303b40',width=1)
 return im
if sys.argv[1]=='thumbs':
 sheet=Image.new('RGB',(405,198),'white');d=ImageDraw.Draw(sheet)
 for i,o in enumerate(options):sheet.paste(thumbnail(o),(135*i,0));d.text((135*i+5,183),o['id'],fill='black')
 sheet.save(R/'thumbnails.png');save(R/'options.json',options);sys.exit()
c=read(R/'choice.json');assert c['reviewed'] and c['sha256']==sha(R/'thumbnails.png')
o=next(a for a in options if a['id']==c['choice'])
N=int(sys.argv[1]);W,H=360,480
p=Paper(W,H,seed=320,grain=.48,tilt=.03)
x,y=p.x,p.y;u=x/(W/H);rng=np.random.default_rng(320);hor=o['h'];mx,my=o['moon'];bx,by=o['boat']
def poly(a):
 im=Image.new('L',(W,H));ImageDraw.Draw(im).polygon([(round(x*W),round(y*H)) for x,y in a],fill=255)
 return np.asarray(im,dtype=np.float32)/255
def stroke(lines,color,size,strength,**kw):
 p.stroke([[(a*W/H,b) for a,b in L] for L in lines],color,size=size,strength=strength,**kw)
def wash(m,color,s,**kw):p.wash(np.clip(m,0,1),color,strength=s,**kw)
def snap(i,name):
 f=R/f'{i:02d}-{name}.png'
 if i<N:
  temp=R/'verify.png';p.save(str(temp));rv=read(R/f'{i:02d}-{name}-review.json');assert rv['reviewed'] and rv['sha256']==sha(f)==sha(temp);temp.unlink()
 else:
  assert not f.exists();p.save(str(f));save(R/f'{i:02d}-{name}-info.json',dict(sha256=sha(f),stage=name))
t=time.perf_counter()
sky=(y<hor).astype(np.float32);sea=1-sky
moon=1-smoothstep(.043,.046,np.sqrt(((u-mx)*W/H)**2+(y-my)**2))
moon=np.clip(moon,0,1)
sm=poly(bp(o,sail));hm=poly(bp(o,hull));cm=poly(cp(o,cliff+[(0,.29)]))
reserve=np.maximum(sm,hm)
navy=mixture({'prussian blue':3,'ultramarine':2,'burnt umber':.6})
waterblue=mixture({'prussian blue':2,'cerulean':2,'burnt sienna':.4})
dark=mixture({'prussian blue':2,'burnt umber':2,'ultramarine':1})
# Sky gradation, reserved moon, warm strip at horizon.
wash(sky*(1-moon),navy,p.grade(90,.80,.06,sky),wetness=.64,vary=.025,hand=.10,name='sky gradient')
p.dry()
wash(sky*(1-moon)*smoothstep(.20,hor,y),mixture({'naples yellow':2,'burnt sienna':.6}),.15,wetness=.45,vary=.035,hand=.10,name='warm horizon')
wash(moon,'naples yellow',.085,wetness=.36,vary=.015,hand=.06,name='moon tint')
p.dry()
far=poly([(0,hor-.027),(.12,hor-.055),(.21,hor-.034),(.33,hor-.065),(.46,hor-.027),(.56,hor-.042),(.68,hor-.012),(.85,hor-.021),(1,hor-.035),(1,hor+.007),(0,hor+.007)])
wash(far,mixture({'ultramarine':2,'burnt sienna':1}),.27,wetness=.48,vary=.04,hand=.13,name='far coast')
p.dry()
# Reserve reflected bands BEFORE wash rather than lifting a vertical patch.
glints=np.zeros((H,W),np.float32)
for i in range(38):
 yy=float(hor+.015+(1-hor-.045)*(i/38)**1.15)
 width=.013+.14*(yy-hor)/(1-hor)
 cx=mx+float(rng.normal(0,width*.37));ln=float(rng.uniform(.016,.09))*((yy-hor)/(1-hor)+.35)
 if i%5==0:ln*=1.6
 glints=np.maximum(glints,poly([(cx-ln,yy),(cx+ln,yy-.0015),(cx+ln*.65,yy+.0035),(cx-ln*.75,yy+.0045)]))
wash(sea*(1-reserve)*(1-glints*.84),waterblue,p.grade(90,.17,.55,sea),wetness=.55,vary=.035,hand=.13,name='sea gradient')
p.dry();snap(1,'atmosphere')
if N==1:sys.exit()
# Large asymmetrical rock silhouette; split into actual sloped surfaces, no noise dots.
wash(cm,dark,.72,wetness=.44,vary=.04,hand=.12,name='cliff')
p.dry()
planes=[[(0,.34),(.10,.35),(.16,.40),(.19,.47),(.11,.45),(0,.42)],[(0,.49),(.17,.48),(.26,.52),(.18,.56),(0,.59)],[(0,.63),(.15,.59),(.26,.61),(.18,.66),(.06,.68),(0,.71)]]
for a in planes:
 m=poly(cp(o,a))*cm
 # lighten just the facing surfaces, with subdued warm tint
 p.lift(m,amount=.42)
 wash(m,mixture({'raw sienna':2,'burnt sienna':1}),.15,wetness=.39,vary=.06,hand=.14,name='rock plane')
p.dry()
# Boat sail and hull with a shared construction, warm cloth and dark wood.
wash(sm,mixture({'naples yellow':3,'raw sienna':1}),.32,wetness=.45,vary=.05,hand=.12,name='sail cloth')
wash(poly(bp(o,[(-.015,-.24),(.021,-.177),(.044,-.102),(.065,-.044),(.018,-.015),(-.005,-.05),(-.018,-.12)]))*sm,mixture({'raw sienna':2,'burnt sienna':1,'ultramarine':.25}),.30,wetness=.44,hand=.10,name='sail shade')
wash(hm,dark,.85,wetness=.40,vary=.03,hand=.10,name='hull')
p.dry()
stroke([bp(o,[(-.015,-.255),(-.015,.026)])],dark,.0038,.85,taper=.14,dry=.13,name='mast')
stroke([bp(o,[(-.144,.008),(-.08,.021),(.045,.018),(.133,-.006)])],'raw sienna',.0035,.58,taper=.3,dry=.16,name='gunwale')
p.dry();snap(2,'silhouettes')
if N==2:sys.exit()
# Review-driven choices for accents.
rv=read(R/'correction.json');assert rv['reviewed']
# Fine seam follows actual curved sail, rig runs to hull, no excessive linework.
stroke([bp(o,[(-.042,-.199),(-.057,-.143),(-.075,-.087),(-.086,-.035)]),bp(o,[(-.015,-.25),(.126,.006)])],mixture({'raw umber':2,'ultramarine':1}),.0022,.59,taper=.26,dry=.30,name='sail seam and stay')
stroke([bp(o,[(-.153,.031),(-.092,.039),(-.02,.04),(.09,.029)])],dark,.004,.60,taper=.6,dry=.38,name='hull lower edge')
# Narrow horizontal broken shadow beneath hull, near waves separated by calm open water.
# Replace the observed trapezoid with broken horizontal reflection bands.
lines=[]
for dy,dx,L in [(.065,-.015,.115),(.074,.006,.097),(.086,-.013,.079),(.099,.025,.054),(.114,-.01,.035)]:
 lines.append([(bx+dx-L,by+dy),(bx+dx,by+dy+.001),(bx+dx+L,by+dy-.001)])
stroke(lines,dark,.0047,.28,taper=.73,dry=.46,name='broken boat reflection')
p.dry()
rip=[]
for i in range(23):
 yy=float(rng.uniform(hor+.023,.98));cx=float(rng.uniform(.29,.98))
 if abs(yy-by)<.077 and abs(cx-bx)<.19:continue
 if abs(cx-mx)<.075:continue
 ln=float(rng.uniform(.025,.10))*(.4+(yy-hor)/(1-hor))
 rip.append([(cx-ln,yy),(cx+ln*.1,yy+.0005),(cx+ln,yy-.001)])
stroke(rip,waterblue,.0028,.26,taper=.65,dry=.65,name='selected wave lines')
# Accent rocks only, avoid uniform contour.
stroke([cp(o,a) for a in [[(.04,.40),(.10,.40),(.16,.43)],[(.06,.55),(.15,.52),(.21,.53)],[(.02,.67),(.10,.63),(.19,.62)]]],dark,.0036,.42,taper=.68,dry=.5,name='rock stratum edges')
# Optional local correction based on actual preview.
if rv.get('softenGlints'):
 wash(sea*glints*(1-reserve),waterblue,.10,wetness=.47,vary=.05,hand=.15,name='subdued glints')
if rv.get('strengthenSail'):
 wash(sm,mixture({'naples yellow':2,'raw sienna':1}),.10,wetness=.40,vary=.03,hand=.10,name='warm sail glaze')
p.dry();snap(3,'revised')
save(R/'revised-result.json',dict(status='PASS',size=[W,H],seconds=time.perf_counter()-t,sha256=sha(R/'03-revised.png'),artQualified=False,medium='watercolor',style='woodblock-inspired graphic wash',mode='procedural-studio'))
