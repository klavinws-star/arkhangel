from pathlib import Path
import struct,zlib,hashlib,json,math,collections
r=Path(__file__).parent
d=r/'materials';d.mkdir(exist_ok=True)
src=r/'../015/models/wisp.png'
def chunk(t,b):return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b)&0xffffffff)
def encode(w,h,rows):
 assert len(rows)==h and all(len(a)==4*w for a in rows)
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\x00'+bytes(a) for a in rows),9))+chunk(b'IEND',b'')
def decode(b):
 assert b[:8]==b'\x89PNG\r\n\x1a\n'
 pos=8;parts=[];done=False
 while pos<len(b):
  n=struct.unpack_from('>I',b,pos)[0];t=b[pos+4:pos+8];v=b[pos+8:pos+8+n]
  assert zlib.crc32(t+v)&0xffffffff==struct.unpack_from('>I',b,pos+8+n)[0]
  pos+=n+12
  if t==b'IHDR':w,h,depth,color,comp,filt,inter=struct.unpack('>IIBBBBB',v);assert (depth,color,comp,filt,inter)==(8,6,0,0,0)
  elif t==b'IDAT':parts.append(v)
  elif t==b'IEND':done=True
 assert done and pos==len(b)
 raw=zlib.decompress(b''.join(parts));stride=4*w+1
 assert len(raw)==h*stride and all(raw[y*stride]==0 for y in range(h))
 return w,h,[[tuple(raw[y*stride+1+4*x:y*stride+5+4*x]) for x in range(w)] for y in range(h)]
w,h,base=decode(src.read_bytes());assert (w,h)==(32,32)
# Artist-assigned palette masks, not a learned material estimator. Alpha 255 means no emission.
spec={(45,39,39):('oxidized_frame',92,255,0,255,210,220),
(135,88,48):('brass',150,255,0,255,236,255),
(220,161,75):('brass',180,255,0,255,244,255),
(245,209,127):('brass_edge',198,255,0,255,250,255),
(56,84,86):('dark_enamel',122,10,0,255,217,235),
(91,145,143):('glass',205,10,0,255,230,255),
(184,230,202):('luminous_glass',211,10,0,90,234,255),
(242,120,40):('ember',160,10,0,205,232,255)}
assert all(p[:3] in spec and p[3]==255 for row in base for p in row)
heights=[[spec[p[:3]][5] for p in row] for row in base]
norm=[];sp=[];count=collections.Counter()
def height(x,y,tx,ty):return heights[max(ty*8,min(ty*8+7,y))][max(tx*8,min(tx*8+7,x))]
for y in range(h):
 nr=[];sr=[]
 for x in range(w):
  label,sm,f0,por,em,ht,ao=spec[base[y][x][:3]];count[label]+=1
  dx=(height(x+1,y,x//8,y//8)-height(x-1,y,x//8,y//8))/120
  dy=(height(x,y+1,x//8,y//8)-height(x,y-1,x//8,y//8))/120
  length=math.sqrt(dx*dx+dy*dy+1)
  nr.extend((round(127.5*(1-dx/length)),round(127.5*(1-dy/length)),ao,ht))
  sr.extend((sm,f0,por,em))
 norm.append(nr);sp.append(sr)
(d/'lantern_wisp.png').write_bytes(src.read_bytes())
(d/'lantern_wisp_n.png').write_bytes(encode(w,h,norm))
(d/'lantern_wisp_s.png').write_bytes(encode(w,h,sp))
def verify(normal,specular):
 wn,hn,n=decode(normal);ws,hs,s=decode(specular)
 assert (wn,hn,ws,hs)==(w,h,w,h)
 for y in range(h):
  for x in range(w):
   label,sm,f0,por,em,ht,ao=spec[base[y][x][:3]]
   assert s[y][x]==(sm,f0,por,em)
   nx,ny,b,a=n[y][x];assert (nx/127.5-1)**2+(ny/127.5-1)**2<=1.001
   assert (b,a)==(ao,ht) and a>=1
 return True
normal=(d/'lantern_wisp_n.png').read_bytes();specular=(d/'lantern_wisp_s.png').read_bytes()
assert verify(normal,specular)
bad=[list(x) for x in sp];bad[0][3]=254 if bad[0][3]!=254 else 255
try:verify(normal,encode(w,h,bad));raise RuntimeError('negative unexpectedly accepted')
except AssertionError:pass
out=dict(scope='LabPBR data-map authoring for original Wisp atlas; channel and per-texel validation, not shader render or proof GeckoLib entity PBR binding',size=[w,h],pixels=w*h,materials=dict(count),negative='changed emission rejected',files={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in d.glob('*.png')},reference='https://shaderlabs.org/wiki/LabPBR_Material_Standard')
(r/'pbr-results.json').write_text(json.dumps(out,indent=2),encoding='utf8')
(d/'README_RU.md').write_text('LabPBR material study, original Wisp atlas. _n = DirectX XY, AO, height; _s = perceptual smoothness, F0/metal, porosity, emission. Brass uses custom metal tint 255, glass uses dielectric F0=10, selected luminous palette has emission. No alpha blending or shader validation. Entity texture integration and actual visual evaluation are pending. Maps are not installed into any pack.\n',encoding='utf8')
print(json.dumps(out))
