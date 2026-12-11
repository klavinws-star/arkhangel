"""The last light — original oil study, using the existing pinned Atelier brush engine.
All guide geometry and light fields authored here, no imported images, no ImageGen.
"""
import sys,pathlib,json,hashlib,time
R=pathlib.Path(__file__).resolve().parent
S=R.parent/'artistic-engine-v03'
sys.path[:0]=[str(S/'python-libs'),str(S/'upstream-water'/'scripts')]
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ndi
from atelier import Painting
from tape import save_tape
f=S/'upstream-water'/'scripts'/'atelier.py';b=f.read_bytes()
assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()=='94554fcf88682436544a13c8f0afbabc972ac159'
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def js(f,a):f.write_text(json.dumps(a,indent=2),encoding='utf-8')
def read(f):return json.loads(f.read_text(encoding='utf-8-sig'))
def rgb(c):return np.array([int(c[i:i+2],16)/255 for i in (1,3,5)],np.float32)
opts=[dict(id='A',h=.56,x=.76,base=.485,scale=1.0,light=.26),dict(id='B',h=.49,x=.71,base=.425,scale=.82,light=.24),dict(id='C',h=.61,x=.80,base=.53,scale=1.08,light=.33)]
def design(o,W,H):
 y,x=np.mgrid[0:H,0:W].astype(np.float32);x/=W-1;y/=H-1
 rng=np.random.default_rng(42)
 def noise(n,m):
  a=rng.normal(0,1,(n,m)).astype(np.float32)
  return np.array(Image.fromarray(a).resize((W,H),Image.Resampling.BICUBIC),np.float32)
 n=noise(8,12);n2=noise(19,31);n3=noise(46,70)
 def ramp(v,a,b):return np.clip((v-a)/(b-a),0,1)
 def lerp(a,b,t):return a+(b-a)*t[:,:,None]
 def tint(c,variation=0):return np.clip(np.ones((H,W,3),np.float32)*rgb(c)+variation*(.66*n+.27*n2)[:,:,None],0,1)
 def poly(ps,soft=.4):
  im=Image.new('L',(W,H));ImageDraw.Draw(im).polygon([(round(a*(W-1)),round(b*(H-1))) for a,b in ps],fill=255)
  m=np.asarray(im,np.float32)/255
  return ndi.gaussian_filter(m,soft) if soft else m
 def paint(m,c):nonlocal guide;guide=guide*(1-m[:,:,None])+c*m[:,:,None]
 h=o['h'];cx=o['x'];base=o['base'];z=o['scale'];lx=o['light']
 # Sky: quiet cold upper mass, warm opening left; cloud forms flow diagonally.
 sky=lerp(rgb('#253c59'),rgb('#edbe85'),ramp(y,0,h))
 glow=np.exp(-((x-lx)/.30)**2-((y-(h-.125))/.22)**2)
 sky=lerp(sky,rgb('#f9d49b'),np.clip(glow*.65,0,1))
 sky=np.clip(sky+(.022*n+.008*n2)[:,:,None],0,1)
 # Long irregular cloud bank, broken only near the bright opening.
 edge=.17+.22*x+.052*np.sin(x*11+1.4)+.034*n
 cloud=ramp(edge-y,-.035,.035)*ramp(y,.015,.11)
 cloud*=1-.76*np.exp(-((x-lx)/.18)**2-((y-.29)/.11)**2)
 cl=lerp(tint('#33445f',.034),tint('#a07978',.045),ramp(y,.10,.41))
 sky=lerp(sky,cl,np.clip(cloud*.94,0,1))
 # Fine horizontal warm-lit lower bands, with larger connected cloud shadows.
 wv=np.sin(18*y+8*x+1.5*n)+.30*n2
 wisps=ramp(wv,.64,1.3)*np.exp(-((y-(h-.13))/.13)**2)
 sky=lerp(sky,tint('#e6ab83',.015),wisps*.34)
 guide=sky.copy();sky_mask=(y<h).astype(np.float32)
 # distant headland, asymmetrical long silhouette with softer edges
 ridge=h-.019-.082*np.exp(-((x-.10)/.22)**2)-.026*np.exp(-((x-.43)/.16)**2)+.010*np.sin(x*25)+.005*n2
 far=ramp(y-ridge,-.003,.003)*(y<h+.012)
 paint(far,lerp(tint('#707f8b',.018),tint('#a99d90',.014),ramp(y,h-.13,h)))
 # Ocean: broad graded temperature field and horizontal groups of wave facets.
 sea=ramp(y,h-.002,h+.002)
 ocean=lerp(tint('#94a5a4',.025),tint('#173d51',.03),ramp(y,h,1))
 gl=np.exp(-((x-lx)/(.12+.37*ramp(y,h,1)))**2)
 ocean=lerp(ocean,lerp(tint('#e8c299',.02),tint('#657e82',.025),ramp(y,h,1)),gl*.70)
 wave=np.sin(61*y+11*x+2.6*n+.4*n2)
 ocean=np.clip(ocean+(.023+.027*ramp(y,h,1))[:,:,None]*wave[:,:,None],0,1)
 paint(sea,ocean)
 # The main headland's silhouette is a set of coherent, authored rock planes.
 dx=cx-.76;dy=base-.485
 def cliff(ps):return poly([(a+dx,b+dy) for a,b in ps])
 rock=cliff([(.565,.605),(.614,.585),(.641,.54),(.675,.525),(.703,.485),(.77,.475),(.805,.489),(.835,.463),(.89,.445),(1.2,.43),(1.2,1.1),(.67,1.1),(.65,.94),(.683,.86),(.64,.81),(.651,.737),(.602,.712),(.614,.662)])
 paint(rock,tint('#31383d',.045))
 planes=[
 ([(.565,.605),(.641,.54),(.703,.485),(.77,.475),(.805,.489),(.89,.445),(1.2,.43),(1.2,.52),(.865,.557),(.775,.536),(.693,.564),(.642,.61)],'#9b9272'),
 ([(.641,.54),(.693,.564),(.67,.686),(.651,.737),(.602,.712),(.614,.662)],'#80685c'),
 ([(.693,.564),(.775,.536),(.765,.63),(.718,.747),(.683,.86),(.65,.94),(.67,1.1),(.79,1.1),(.81,.82),(.795,.69),(.80,.57)],'#5a5050'),
 ([(.775,.536),(.865,.557),(.84,.683),(.80,.77),(.81,.89),(.79,1.1),(.96,1.1),(.94,.88),(.91,.70),(.96,.54)],'#47444b'),
 ([(.614,.662),(.651,.737),(.676,.766),(.683,.86),(.65,.94),(.615,.96),(.603,.87),(.615,.82),(.595,.78)],'#51494b'),
 ([(.865,.557),(.96,.54),(1.2,.52),(1.2,.81),(.97,.73),(.91,.70),(.94,.88),(.96,1.1),(1.2,1.1),(1.2,.82)],'#343b43')]
 for ps,c in planes:paint(cliff(ps)*rock,tint(c,.038))
 # Narrow grass strip and ochre paths follow the summit, no floating structure.
 grass=cliff([(.641,.54),(.675,.525),(.703,.485),(.77,.475),(.805,.489),(.835,.463),(.89,.445),(1.2,.43),(1.2,.46),(.88,.478),(.81,.508),(.765,.506),(.70,.523),(.67,.557)])
 paint(grass,tint('#8b805b',.04))
 # Lighthouse tapered geometry with warm side and cool shadow, distinct roof/lantern/rail.
 def tower(ps,soft=.35):return poly([(cx+a*z,base+b*z) for a,b in ps],soft)
 masonry=tower([(-.032,0),(-.024,-.193),(.019,-.193),(.031,0)])
 sh=tower([(.006,-.193),(.019,-.193),(.031,0),(.011,0)])
 paint(masonry,lerp(tint('#e9cfa8',.008),tint('#beab96',.016),ramp(y,base-.17,base)))
 paint(sh,tint('#8b9196',.011))
 footing=tower([(-.041,0),(-.040,-.017),(.036,-.017),(.042,0)])
 paint(footing,tint('#827b70',.012))
 lantern=tower([(-.029,-.192),(-.029,-.226),(.025,-.226),(.025,-.192)])
 paint(lantern,tint('#293c48'))
 glass=tower([(-.019,-.197),(-.019,-.221),(.012,-.221),(.012,-.197)])
 paint(glass,tint('#f7cf82',.012))
 roof=tower([(-.043,-.226),(-.009,-.254),(.033,-.226)])
 paint(roof,tint('#56444a',.017))
 balcony=tower([(-.042,-.193),(-.042,-.200),(.038,-.200),(.038,-.193)])
 paint(balcony,tint('#3d4249'))
 for t in [-.025,-.007,.014,.032]:
  paint(tower([(t,-.202),(t,-.214),(t+.003,-.214),(t+.003,-.202)]),tint('#535b5c'))
 for a,b in [(-.011,-.13),(-.005,-.075)]:
  paint(tower([(a,b),(a+.009,b),(a+.009,b+.023),(a,b+.023)]),tint('#464e58'))
 # attached keeper's cottage, lower volume offset to right.
 cottage=tower([(.027,0),(.027,-.058),(.110,-.058),(.117,-.004)])
 paint(cottage,tint('#c6b294',.015))
 paint(tower([(.020,-.058),(.063,-.098),(.126,-.058)]),tint('#6d4a47',.018))
 paint(tower([(.083,-.045),(.10,-.045),(.10,-.020),(.083,-.020)]),tint('#e9bb75'))
 tower_mask=np.maximum.reduce([masonry,lantern,roof,balcony,footing,cottage,tower([(.020,-.058),(.063,-.098),(.126,-.058)])])
 # Wave foam at the base, broken and directional, tied to the rock outline.
 foam=np.zeros_like(x)
 for ax,ay,rx,ry in [(.597,.72,.082,.009),(.626,.825,.093,.014),(.619,.95,.10,.015),(.548,.855,.075,.008),(.585,.655,.049,.006)]:
  d=((x-ax-dx)/rx)**2+((y-ay-dy)/ry)**2
  foam=np.maximum(foam,np.clip(1-d+.34*n2,0,1))
 foam*=sea*(1-rock)
 paint(foam*.74,lerp(tint('#b1c6c6',.024),tint('#e0d9c2',.025),gl))
 # Broken horizontal sparkle in the light corridor, not an array of identical lines.
 shine=np.clip((wave-.58)*1.8,0,1)*gl*ramp(y,h+.01,h+.16)*(1-rock)*(1-tower_mask)
 paint(shine*.42,tint('#d6bba0',.021))
 return guide.astype(np.float32),dict(sky=sky_mask*(1-far),far=far,sea=sea*(1-rock),rock=rock,grass=grass,tower=tower_mask,foam=foam,shine=shine),sky,ocean
def image(a):return Image.fromarray(np.uint8(np.clip(a,0,1)*255),'RGB')
if sys.argv[1]=='thumbs':
 sheet=Image.new('RGB',(720,180),'#ddd5c5');d=ImageDraw.Draw(sheet)
 for i,o in enumerate(opts):
  g,_,_,_=design(o,240,160);im=image(g);im.save(R/('thumb-'+o['id']+'.png'));sheet.paste(im,(240*i,0));d.text((i*240+5,163),o['id'],fill='black')
 sheet.save(R/'thumbnails.png');js(R/'options.json',opts);sys.exit()
c=read(R/'choice.json');assert c['reviewed'] and c['sha256']==sha(R/'thumbnails.png')
o=next(a for a in opts if a['id']==c['choice'])
W,H=840,560
g,m,sky,ocean=design(o,W,H);n=int(sys.argv[1]);assert n in (1,2)
if n==1:image(g).save(R/'value-plan.png')
else:assert np.array_equal(np.asarray(image(g)),np.asarray(Image.open(R/'value-plan.png')))
p=Painting(W,H,seed=423,ground=(.38,.36,.33),weave=.56,tape=True)
t=time.perf_counter()
def pass_(mask,col,**kw):
 defaults=dict(density=.98,load=.96,opacity=.98,pickup=.26,jitter=.021,hue=.013,marble=.22,wobble=.07,overshoot=.04,clip=.88,ctol=.13,soft=.16,size_var=.26,batches=2,taper=.36,thickness=.5)
 defaults.update(kw);p.strokes(mask,col,**defaults)
# Original brush strokes, back to front; broad smooth sky, then material-specific directions.
pass_(np.ones_like(m['sky']),g,flow=0,size=.096,length=3.0,density=1.1,clip=0,ctol=.25,name='tonal underpainting')
pass_(m['sky'],sky,flow=.11,size=.073,length=4.0,opacity=.89,density=1.0,soft=.30,jitter=.01,hue=.007,ctol=.16,name='quiet atmospheric sky')
pass_(m['far'],g,flow=.06,size=.019,length=3.3,soft=.22,density=1.05,name='distant land')
pass_(m['sea'],ocean,flow=0,size=.035,length=5.5,density=1.1,soft=.14,opacity=.88,ctol=.14,name='ocean planes')
p.dry(.5)
pass_(m['rock'],g,flow=1.18,size=.042,length=3.1,density=1.1,soft=.08,ctol=.12,marble=.34,jitter=.027,thickness=.8,name='cliff planes')
pass_(m['grass'],g,flow=-.20,size=.019,length=3.4,density=1.0,soft=.1,name='clifftop')
pass_(m['tower'],g,flow=1.57,size=.0075,length=2.3,density=1.3,soft=.06,ctol=.10,jitter=.009,hue=.004,clip=.99,size_var=.12,name='lighthouse')
p.dry(.4)
if n==1:
 p.save(str(R/'01-block-in.png'));js(R/'01-info.json',dict(sha256=sha(R/'01-block-in.png'),seconds=time.perf_counter()-t));sys.exit()
rv=read(R/'01-review.json');assert rv['reviewed'] and rv['sha256']==sha(R/'01-block-in.png')
p.save(str(R/'verify.png'));assert sha(R/'verify.png')==rv['sha256'];(R/'verify.png').unlink()
# Final focused passes: support forms with edge hierarchy, no global detail.
pass_(m['rock']*(1-m['grass']),g,flow=1.11,size=.019,length=3.0,density=.67,opacity=.78,clip=.97,ctol=.105,jitter=.018,thickness=.88,knife=True,name='broken rock planes')
pass_(m['foam'],g,flow=-.055,size=.0075,length=3.5,density=.8,opacity=.92,clip=.95,ctol=.14,jitter=.018,thickness=.9,soft=.10,name='sea foam')
pass_(m['shine']*.75,g,flow=0,size=.005,length=5.2,density=.60,opacity=.83,clip=.92,ctol=.14,jitter=.009,soft=.10,name='broken evening reflection')
pass_(m['tower'],g,flow=1.57,size=.0035,length=2.9,density=.9,opacity=.95,clip=.995,ctol=.07,jitter=.004,hue=.003,soft=.06,size_var=.12,thickness=.45,name='selective lighthouse edges')
p.dry(.65);out=R/'The Last Light.png';p.save(str(out));save_tape(p,str(R/'finish.tape'),title='The Last Light')
js(R/'result.json',dict(status='PASS',sha256=sha(out),size=[W,H],strokes=p.n_strokes,seconds=time.perf_counter()-t,medium='Atelier procedural oil',nativePaint=False,artQualified=False))
