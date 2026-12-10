"""Explicit medium routing and reviewed geometry, original pinned rendering engines.
Usage: studio.py routes | tests | thumbs SCENE | geometry SCENE | render SCENE MEDIUM STYLE STAGE
Oil-v6 explicit stroke plans use render-v6 command; no automatic conversion from a stage scene.
"""
import sys,pathlib,json,hashlib,time,math,subprocess
R=pathlib.Path(__file__).resolve().parent
LAB=R.parent
S=LAB/'artistic-engine-v03'
F=LAB/'artistic-engine-v05'
sys.path[:0]=[str(F/'upstream'),str(F/'python-libs'),str(S/'python-libs'),str(S/'upstream-water'/'scripts')]
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ndi
from stage import Scene,Camera,box,plane,cylinder,lathe,torus
def read(f):return json.loads(f.read_text(encoding='utf-8-sig'))
def save(f,x):f.write_text(json.dumps(x,indent=2),encoding='utf-8')
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def blob(f):
 b=f.read_bytes();return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
registry=read(R/'routes.json')
scene_db=read(R/'scenes.json')['scenes']
def route(medium,style=None,kind='stage-scene',mode='procedural-studio'):
 if mode!=registry['mode']:raise ValueError('Native or unknown execution mode unavailable')
 candidates=[r for r in registry['routes'] if r['medium']==medium and r['input']==kind and (style is None or style in r['style'])]
 if len(candidates)!=1:raise ValueError('No unique route: explicit medium/style/input required; no fallback')
 return candidates[0]
def scene_info(id):
 return next(s for s in scene_db if s['id']==id)
def check_sources():
 expected={S/'upstream-water/scripts/stage.py':'cf2aa0a0097701994b69b12f47fd4115fb159f90',S/'upstream-water/scripts/atelier.py':'94554fcf88682436544a13c8f0afbabc972ac159',S/'upstream-water/scripts/aquarelle.py':'0fb78d904c4c01f0ad38ac9c2388f05b837771a7',F/'upstream/fusain.py':'e4a19589b29a931c7f8568222267b113305745c1'}
 for p,h in expected.items():assert blob(p)==h,p.name
def arch(sc):
 # 1.50 m opening, springline 1.42 m, crown 2.17 m, masonry thickness .42 m.
 # All solids grounded; cylindrical opening runs completely through the masonry.
 cut=[box((0,.70,.65),(.75,.73,.60)),cylinder((0,1.42,.05),1.2,.75,rot=(90,0,0))]
 sc.add('wall',box((0,1.42,.65),(2.05,1.42,.21)), '#bdac90',cut=cut,grain=(1,0,0))
 # Arch trim is an actual annular solid, clipped below springline. Its inner opening matches wall.
 sc.add('arch.ring',cylinder((0,1.42,.365),.12,.96,rot=(90,0,0)),'#d7c09a',cut=[cylinder((0,1.42,.25),.40,.75,rot=(90,0,0)),box((0,.60,.42),(1.2,.82,.4))],grain=(1,0,0))
 for sign in (-1,1):
  x=sign*.855
  sc.add('arch.pier'+str(sign),box((x,.71,.42),(.105,.71,.09),r=.012),'#d0b894',grain=(0,1,0))
  sc.add('arch.cap'+str(sign),box((x,1.42,.41),(.135,.055,.12),r=.008),'#dbc7a8')
  sc.add('arch.plinth'+str(sign),box((x,.09,.39),(.15,.09,.14),r=.012),'#c4ac87')
 # Floor through opening and shallow threshold; distant darker side wall beyond opening.
 sc.add('step',box((0,.035,.68),(.73,.035,.38),r=.012),'#a99278')
 sc.add('rear',box((.90,1.20,2.85),(1.60,1.20,.12)),'#87938b',importance=.4)
 sc.add('ground',plane((0,0,0),(0,1,0)),'#b1a184',grain=(0,0,1),importance=.4)
def lamp(sc):
 sc.add('ground',plane((0,0,0),(0,1,0)),'#7f7567',grain=(1,0,0),importance=.4)
 # Base rests on table. Pole sits in base and reaches shade support.
 sc.add('lamp.base',lathe((.30,0,.25),[(0,.235),(.025,.25),(.065,.245),(.085,.17),(.11,.095)]),'#aa8545',kind='metal',gloss=.23)
 sc.add('lamp.stem',cylinder((.30,.105,.25),.90,.028),'#b28a49',kind='metal',gloss=.36)
 sc.add('lamp.collar',lathe((.30,.93,.25),[(0,.04),(.025,.07),(.09,.065)]),'#bd9b57',kind='metal',gloss=.22)
 # Bell shade with open lower cavity; top terminates at the stem.
 outer=lathe((.30,.88,.25),[(0,.33),(.025,.335),(.12,.29),(.34,.17),(.42,.10),(.45,.065)])
 inner=lathe((.30,.87,.25),[(0,.31),(.035,.31),(.13,.267),(.34,.147),(.41,.079)])
 sc.add('lamp.shade',outer,'#c29c56',cut=inner,kind='metal',gloss=.22,grain=(0,1,0))
 sc.add('lamp.rim',torus((.30,.898,.25),.326,.012),'#99743a',kind='metal',gloss=.32)
 sc.add('lamp.finial',lathe((.30,1.31,.25),[(0,.055),(.035,.065),(.068,.038),(.086,.015)]),'#ba9350',kind='metal',gloss=.25)
 # Covers/page blocks contact exactly and are stacked, not intersecting lamp base.
 for i,(y,x,z,ang,c) in enumerate([(0,-.42,.20,-9,'#694d3e'),(.13,-.39,.18,8,'#485c67')]):
  sc.add('books.cover'+str(i),box((x,y+.065,z),(.32,.065,.22),rot=(0,ang,0),r=.012),c)
  sc.add('books.pages'+str(i),box((x,y+.065,z-.006),(.305,.046,.216),rot=(0,ang,0),r=.004),'#cfbf99',grain=(1,0,0))
def geometry(s,o,size,res):
 sc=Scene(Camera(o['position'],o['look'],fov=o['fov']),key=s['light'],shadow=.5,soft=12,backdrop=tuple(s['backdrop']))
 {'sandstone':arch,'desk-lamp':lamp}[s['recipe']](sc)
 return sc.render(tuple(size),res=res)
def img(B):return Image.fromarray(np.uint8(np.clip(B.study,0,1)*255),'RGB')
def thumb(s):
 out=R/s['id'];out.mkdir(exist_ok=False)
 sheet=Image.new('RGB',(480,140),'white');d=ImageDraw.Draw(sheet)
 for i,o in enumerate(s['cameraOptions']):
  B=geometry(s,o,(160,120),100)
  pic=img(B);pic.save(out/('thumb-'+o['id']+'.png'))
  sheet.paste(pic,(160*i,0));d.text((160*i+5,123),o['id'],fill='black')
 sheet.save(out/'thumbnails.png')
def chosen(s):
 d=R/s['id'];c=read(d/'choice.json')
 assert c['reviewed'] and c['reason'] and c['sha256']==sha(d/'thumbnails.png')
 o=dict(next(o for o in s['cameraOptions'] if o['id']==c['choice']))
 if 'adjustedFov' in c:
  assert 20<=c['adjustedFov']<=o['fov'];o['fov']=c['adjustedFov']
 return o
def make_geometry(s):
 d=R/s['id'];B=geometry(s,chosen(s),s['size'],200)
 f=d/'geometry.png';assert not f.exists();img(B).save(f)
 # Shape diagnostics: visible fraction, bounding box, and subject contact geometry.
 metrics={}
 for g in s['subject']:
  m=B.group(g)>.5;ys,xs=np.where(m)
  metrics[g]={'pixels':int(m.sum()),'bbox':[int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())]} if len(xs) else {'pixels':0}
 save(d/'geometry-info.json',{'sha256':sha(f),'groups':metrics,'source':'authored 3D geometry, not an imported image'})
def render(s,r,n):
 t=time.perf_counter();d=R/s['id'];g=read(d/'geometry-review.json')
 assert g['reviewed'] and g['sha256']==sha(d/'geometry.png') and g['approvedForStudy']
 B=geometry(s,chosen(s),s['size'],200)
 assert np.array_equal(np.asarray(img(B)),np.asarray(Image.open(d/'geometry.png').convert('RGB')))
 m=r['id'];out=d/m;out.mkdir(exist_ok=True)
 W,H=s['size'];subject=np.maximum.reduce([B.group(x) for x in s['subject']])
 def snap(p,i,name):
  f=out/f'{i:02d}-{name}.png'
  if i<n:
   temp=out/'verify.png';p.save(str(temp));rv=read(out/f'{i:02d}-{name}-review.json');assert rv['reviewed'] and rv['sha256']==sha(f)==sha(temp);temp.unlink()
  else:
   assert not f.exists();p.save(str(f));save(out/f'{i:02d}-{name}-info.json',dict(sha256=sha(f),stage=name))
 if m=='atelier':
  from atelier import Painting
  from stage import paint,masses
  from tape import save_tape
  assert n in (1,2)
  p=Painting(W,H,seed=77,ground=(.57,.54,.48),tape=True)
  # Original stage painter has a broad lay-in and far-to-near plan. First view broad forms only.
  plan=masses(p,B,focus=s['focus'],loose=1.6)
  paint(p,B,focus=s['focus'],plan=plan,loose=1.6,touches=False,highlights=False)
  snap(p,1,'forms')
  if n==1:return
  rv=read(out/'01-forms-review.json')
  # A separate finish: focused surface strokes, not another all-image pass.
  from atelier import blur
  focus=B.group(s['focus'])
  study=B.study.copy()
  if s['recipe']=='desk-lamp':
   shade=B.group('lamp.shade');xx=np.broadcast_to(np.linspace(0,1,W)[None,:],(H,W))
   glow=shade*np.exp(-((xx-.64)/.095)**2)*(.55+.45*np.clip(B.light,0,1))
   study=np.clip(study+glow[:,:,None]*np.array([.23,.17,.07],np.float32),0,1)
  p.strokes(focus,study,flow=B.flow,size=.009,length=3.0,pickup=.28,refine=.1,ctol=.15,thickness=.85,name='focus finish')
  p.dry(.5)
  snap(p,2,'finish');save_tape(p,str(out/'finish.tape'),title=s['title'])
 elif m=='aquarelle':
  from aquarelle import Paper,mixture
  assert n in (1,2)
  p=Paper(W,H,seed=77,grain=.68,tilt=.08)
  lum=B.study@np.array([.299,.587,.114],np.float32)
  # Reserve subject lights and keep warm/cool neutral background.
  bg=np.clip(1-subject,0,1)
  p.wet(bg,amount=.62)
  p.wash(bg,mixture({'cerulean':2,'raw sienna':1}),strength=p.grade(90,.10,.045),wetness=.7,hand=.35,name='background')
  p.dry()
  for prefix,color in s['palette'].items():
   mask=B.group(prefix)
   if mask.max()>.5:
    p.wash(mask,color,strength=np.clip(.05+(.8-lum)*.40,.035,.35),wetness=.55,hand=.30,name=prefix)
  p.dry();snap(p,1,'wash')
  if n==1:return
  shadow=np.clip((.65-lum)*.85,0,.34)
  for prefix,color in s['palette'].items():
   mask=B.group(prefix)
   if mask.max()>.5:
    p.wash(mask,mixture({'ultramarine':1,'burnt sienna':1}),strength=shadow,wetness=.44,hand=.20,name=prefix+' shade')
  # Focal shadow structure, tied to the reviewed physical geometry rather than noise.
  focal=B.group(s['focus']);deep=np.clip((.55-lum)*1.25,0,.36)
  p.wash(focal,mixture({'ultramarine':1,'raw umber':1}),strength=deep,wetness=.43,hand=.18,name='inner form shadow')
  cast=B.group(s['ground'])*np.clip((.55-lum)*1.0,0,.32)
  p.wash(cast,mixture({'raw umber':1,'ultramarine':1}),strength=.40,wetness=.56,hand=.25,name='cast shadow')
  p.dry();snap(p,2,'finish')
 elif m in ('fusain-charcoal','fusain-graphite'):
  from fusain import Sheet,draw_subject,ground_shadow
  assert n in (1,2)
  graphite=m.endswith('graphite');p=Sheet(W,H,seed=77,paper='ingres' if graphite else 'grey',stick='graphite' if graphite else 'vine',tooth=.76 if graphite else .95)
  # The upstream function builds light, shadow and contours on the shared solid geometry.
  draw_subject(p,B,subject,fur=0,body=.08,shade=.65,scale=.85,ao=.35,core_rub=.35,name=s['id'])
  ground_shadow(p,B,s['ground'],subject=subject,depth=.68)
  snap(p,1,'forms')
  if n==1:return
  # Only strengthen focal edge; preserve paper whites and avoid a global darkening.
  focus=B.group(s['focus'])
  p.contour(focus,weight=np.clip(1-B.light,0,1),pressure=.63,width=.002,seg=(.02,.08),gap=.46,lost=.40,name='focal edge')
  snap(p,2,'finish')
 else:raise ValueError('wrong route')
 final=out/'02-finish.png';save(out/'result.json',dict(status='PASS',route=m,scene=s['id'],size=[W,H],seconds=time.perf_counter()-t,sha256=sha(final),artQualified=False,mode=registry['mode']))
def tests():
 cases=[('oil','tonal-oil','explicit-stroke-plan','oil-v6'),('oil','night-impasto','explicit-stroke-plan','oil-v6'),('oil','spatial-oil','stage-scene','atelier'),('watercolor','transparent-wash','stage-scene','aquarelle'),('charcoal','tonal-charcoal','stage-scene','fusain-charcoal'),('graphite','tonal-graphite','stage-scene','fusain-graphite')]
 for med,sty,kind,id in cases:assert route(med,sty,kind)['id']==id
 negatives=[('oil','tonal-oil','stage-scene','procedural-studio'),('watercolor','spatial-oil','stage-scene','procedural-studio'),('acrylic',None,'stage-scene','procedural-studio'),('oil','spatial-oil','stage-scene','native')]
 for a in negatives:
  try:route(*a)
  except ValueError:continue
  raise AssertionError('unexpected fallback')
 save(R/'route-tests.json',dict(status='PASS',positive=len(cases),negative=len(negatives),scope='selection tests, not rendering qualification'))
 print('routing PASS',len(cases),len(negatives))
if __name__=='__main__':
 check_sources();cmd=sys.argv[1]
 if cmd=='routes':print(json.dumps(registry,indent=2))
 elif cmd=='tests':tests()
 elif cmd=='thumbs':thumb(scene_info(sys.argv[2]))
 elif cmd=='geometry':make_geometry(scene_info(sys.argv[2]))
 elif cmd=='render':render(scene_info(sys.argv[2]),route(sys.argv[3],sys.argv[4]),int(sys.argv[5]))
 elif cmd=='render-v6':
  r=route('oil',sys.argv[2],'explicit-stroke-plan')
  plan=pathlib.Path(sys.argv[3]).resolve()
  assert LAB in plan.parents and plan.suffix=='.json'
  data=read(plan);assert data['style']==sys.argv[2]
  # Original validated checkpoint runner; it refuses overwriting existing stage files.
  subprocess.run(['node',str(LAB/r['backend']),str(plan),str(int(sys.argv[4]))],check=True)
 else:raise ValueError(cmd)
