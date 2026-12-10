from pathlib import Path
import shutil
r=Path(__file__).parent
for n in ('rain','dawn'):
 p=r/'edition'/f'{n}.svg';shutil.copyfile(p,r/'evidence'/f'{n}-before.svg')
def edit(n,pairs):
 p=r/'edition'/f'{n}.svg';s=p.read_bytes().decode('utf-8')
 for a,b in pairs:
  if s.count(a)!=1:raise ValueError((n,a,s.count(a)))
  s=s.replace(a,b)
 p.write_bytes(s.encode('utf-8'))
edit('rain',[
 ('<ellipse cx="535" cy="480" rx="260" ry="180" fill="url(#glow)"/>','<ellipse cx="535" cy="480" rx="260" ry="180" fill="url(#glow)"/><ellipse cx="549" cy="516" rx="142" ry="15" fill="#121c26" opacity=".8"/><path d="M462 477l-2 34q12 18 25 3l3-29M623 475l-4 32q12 15 24-1l4-29" fill="#0c151e" stroke="#64716a" stroke-width="2"/><path d="M477 509l4 14M631 506l11 12" stroke="#111923" stroke-width="6"/>'),
 ('stroke="#121b23" stroke-width="5"','stroke="#121b23" stroke-width="3"'),
 ('<path d="M461 488v13q11 15 24 0v-10M620 483v16q10 10 20-2v-16" fill="#131e27"/>','<path d="M429 470Q475 494 541 475L665 465" fill="none" stroke="#493f39" stroke-width="4"/><path d="M435 476Q477 490 528 479" stroke="#d19a67" stroke-width="1.5" fill="none"/>'),
 ('<rect width="1000" height="760" fill="url(#rain)"/>','<g stroke="#d9b786" stroke-linecap="round" fill="none" opacity=".4"><path d="M440 536q37-9 68-3m-51 26 38-5m-88 47q44-9 87-8m-135 76q70-16 132-14m-184 81q95-18 159-17" stroke-width="2.5"/><path d="M467 548l34-4m-100 77 63-8m-104 75 82-14" stroke-width="1"/></g><rect width="1000" height="760" fill="url(#rain)" opacity=".72"/>')])
edit('dawn',[
 ('<g fill="#ddba91" opacity=".36">','<g fill="#ddba91" opacity=".18">'),
 ('<path d="M118 471L151 466L166 492L145 537L101 532L99 497ZM343 452L369 451L376 473L362 498L335 494L333 473Z" fill="#1f323b"/>','<path d="M118 471L151 466L166 492L145 537L101 532L99 497ZM343 452L369 451L376 473L362 498L335 494L333 473Z" fill="#1f323b"/><g stroke="#263b43" fill="none" opacity=".54" stroke-linecap="round"><path d="M98 540q34 4 69-2m-65 11q32 3 55 0m-48 12 38 1m-28 11 22 1M333 502q26 3 49-2m-43 12 37 2m-24 10 16 1" stroke-width="4"/></g><g stroke="#e4c49c" fill="none" opacity=".43" stroke-linecap="round"><path d="M680 411q34-4 63 0m-83 12 105 3m-80 17 64-2m-103 18q66-6 133 1m-89 16 72 3m-142 16q99-7 196 6m-118 21 77 3m-160 26q119-9 232 12m-179 23 85 1m-124 27q117-10 237 10" stroke-width="2"/><path d="M704 418h28m-51 25 22-1m25 33 49 1m-121 32 41-4m88 31 58 5m-209 63 57-3" stroke-width="1"/></g>'),
 ('<rect width="1000" height="760" fill="url(#paper)"/>','<rect width="1000" height="760" fill="url(#paper)" opacity=".37"/>')])
