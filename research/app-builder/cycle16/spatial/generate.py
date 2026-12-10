import json, math, pathlib
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
root=pathlib.Path(__file__).parent
W,H=1000,720
# Local coordinates: 100 units = 1 km. All terrain and paths fictional.
def height(x,y):
 return 112+245*np.exp(-((x-745)/255)**2-((y-195)/185)**2)+175*np.exp(-((x-280)/210)**2-((y-185)/240)**2)+72*np.exp(-((x-820)/190)**2-((y-610)/210)**2)+14*np.sin(x/79)*np.cos(y/93)
X,Y=np.meshgrid(np.linspace(0,W,201),np.linspace(0,H,145)); Z=height(X,Y)
fig,ax=plt.subplots(); cs=ax.contour(X,Y,Z,levels=np.arange(130,470,20)); layers=[]
for level,segs in zip(cs.levels,cs.allsegs):
 for seg in segs:
  if len(seg)<5:continue
  pts=seg[::2]; d='M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in pts);layers.append(f'<path d="{d}" class="contour {"major" if round(level)%100==10 else ""}"/>')
plt.close(fig)
land='''<rect width="1000" height="720" fill="#e9e9d8"/><path fill="#d5dfc8" d="M0 0H1000V170L921 203 829 146 711 187 638 111 509 148 412 91 267 154 145 103 0 165Z"/><path fill="#d5dfc8" d="M0 360 96 308 182 352 251 436 361 426 411 513 373 720H0Z M1000 354 921 301 820 358 733 400 756 501 895 528 1000 486Z"/><path fill="#dce4ce" d="M0 650 218 545 340 627 478 570 661 623 772 567 1000 610V720H0Z"/><path fill="#b4ced1" stroke="#8aafb2" stroke-width="1.6" d="M483 259C523 228 557 234 579 269S612 321 590 355 540 363 543 403 516 447 485 421 455 380 465 349 448 299 483 259Z"/><path fill="none" stroke="#9dbfc4" stroke-width="5" d="M524 430Q519 479 564 510T611 593Q605 651 660 720"/><path fill="none" stroke="#faf8eb" stroke-width="10" d="M0 594Q163 582 238 616T421 619Q535 584 624 620T1000 635"/><path fill="none" stroke="#bdb9a5" stroke-width="1.2" stroke-dasharray="5 5" d="M0 594Q163 582 238 616T421 619Q535 584 624 620T1000 635"/>'''
# Explicit original geometry; sample each straight leg at <=8 map units.
points={'gate':(220,575),'bridge':(392,495),'lake':(447,345),'saddle':(624,240),'peak':(745,195),'lookout':(821,410),'pine':(633,526),'spring':(280,185),'grove':(150,360),'north':(454,219),'passage':(590,213),'south':(435,451),'crossing':(564,510),'east':(650,368)}
names={'gate':'Южный вход','bridge':'Лесная развилка','lake':'Озеро Линь','saddle':'Перевал','peak':'Каменный гребень','lookout':'Смотровая','pine':'Сосновый мыс','spring':'Родник','grove':'Берёзовая роща','north':'Северный берег','passage':'Каменная тропа','south':'Южный берег','crossing':'Мост через Линь','east':'Восточный берег'}
variants=[('shore','У воды','Низкая петля по западному берегу озера.',['gate','bridge','lake','south','gate']),('ridge','Каменный гребень','Подъём к гребню с обзором восточной долины.',['gate','bridge','lake','north','passage','saddle','peak','lookout','pine','crossing','south','gate']),('forest','Северный лес','Тихий маршрут через рощу и родник.',['gate','grove','spring','lake','bridge','gate'])]
routes=[]
for rid,title,desc,ids in variants:
 samples=[]; dist=0; stops=[]; vertices=[]
 for i,ident in enumerate(ids):
  x,y=points[ident];stops.append({'id':ident,'name':names[ident],'distance':round(dist,4)})
  if i==len(ids)-1:break
  x2,y2=points[ids[i+1]]; n=math.ceil(math.hypot(x2-x,y2-y)/8)
  # Shared deterministic, gentle curved segments; identical endpoints and reversal.
  dx,dy=x2-x,y2-y; length=math.hypot(dx,dy); sign=1 if ident<ids[i+1] else -1
  offset=min(8,length*.04)*sign
  for j in range(n):
   t=j/n; a=x+dx*t-dy/length*offset*math.sin(math.pi*t); b=y+dy*t+dx/length*offset*math.sin(math.pi*t)
   if vertices:dist+=math.dist(vertices[-1],(a,b))/100
   vertices.append((a,b));samples.append([round(a,3),round(b,3),round(dist,5),round(float(height(a,b)),2)])
  dist+=math.dist(vertices[-1],(x2,y2))/100
  vertices.append((x2,y2))
 x,y=points[ids[-1]]; samples.append([x,y,round(dist,5),round(float(height(x,y)),2)])
 ascent=sum(max(0,b[3]-a[3]) for a,b in zip(samples,samples[1:]));routes.append(dict(id=rid,title=title,description=desc,stops=stops,samples=samples,distance=round(dist,3),ascent=round(ascent),highest=round(max(p[3] for p in samples)),path='M'+' L'.join(f'{p[0]:.3f} {p[1]:.3f}' for p in samples)))
# Placement is explicit and separate from map coordinate data.
labels='''<g class="terrain-labels"><text x="106" y="109" class="region">С Е В Е Р Н Ы Й  Л Е С</text><text x="678" y="95" class="region">К А М Е Н Н Ы Й  Х Р Е Б Е Т</text><text x="520" y="330" text-anchor="middle" class="water-label">оз. Линь</text><text x="88" y="453" class="region">БЕРЁЗОВАЯ РОЩА</text><text x="806" y="570" class="region">ТИХАЯ ДОЛИНА</text><text x="710" y="208" class="spot-height">▲ 357</text></g>'''
# Label actual summit from model rather than hardcoded value.
labels=labels.replace('▲ 357',f'▲ {round(float(height(*points["peak"])))}')
lake=land[land.index('<path fill="#b4ced1"'):land.index('<path fill="none" stroke="#9dbfc4"')];mapSvg=land+'<g id="contours">'+''.join(layers)+'</g>'+lake+labels
(root/'terrain.json').write_text(json.dumps({'width':W,'height':H,'unitsPerKm':100,'routes':routes,'points':points,'names':names},ensure_ascii=False,indent=2)+'\n')
(root/'map.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 720"><style>.contour{fill:none;stroke:#9ba38a;stroke-width:.7}.major{stroke-width:1.2}.region{font:12px sans-serif;fill:#63735d}.water-label{font:italic 20px Georgia;fill:#3e686d}.spot-height{font:12px sans-serif;fill:#435747}</style>'+mapSvg+'</svg>')
html=(root/'template.html').read_text();html=html.replace('<!-- MAP -->',mapSvg).replace('/* DATA */',json.dumps(routes,ensure_ascii=False,separators=(',',':'))).replace('/* POINTS */',json.dumps({k:{'xy':v,'name':names[k]} for k,v in points.items()},ensure_ascii=False));(root/'sever.html').write_text(html)
