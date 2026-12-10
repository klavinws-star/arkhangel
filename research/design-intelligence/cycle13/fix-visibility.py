from pathlib import Path
import shutil
r=Path(__file__).parent
p=r.parent/'design-intelligence/references/visibility-audit.mjs';shutil.copyfile(p,r/'evidence/visibility-before.mjs')
s=p.read_text(encoding='utf8')
a='const br=a.getBoundingClientRect(),left=br.left+a.clientLeft,top=br.top+a.clientTop;'
b='''// DOMRect is in viewport units, client metrics are in local CSS units.
 const effectiveZoom=node=>{if(Number.isFinite(node.currentCSSZoom)&&node.currentCSSZoom>0)return node.currentCSSZoom;let factor=1;for(let n=node;n;n=n.parentElement){const v=parseFloat(getComputedStyle(n).zoom);if(Number.isFinite(v)&&v>0)factor*=v}return factor};
 const br=a.getBoundingClientRect(),factor=effectiveZoom(a),left=br.left+a.clientLeft*factor,top=br.top+a.clientTop*factor;'''
assert s.count(a)==1;s=s.replace(a,b).replace('left+a.clientWidth','left+a.clientWidth*factor').replace('top+a.clientHeight','top+a.clientHeight*factor')
s=s.replace("if(a===el)continue;","if(a===el){if(a.matches(':modal'))break;continue;}")
s=s.replace("ancestors.push({axis:'y',tag:a.tagName,id:a.id})}","ancestors.push({axis:'y',tag:a.tagName,id:a.id})}\n if(a.matches(':modal'))break;")
p.write_bytes(s.encode('utf8'))
p=r/'historical.mjs';shutil.copyfile(p,r/'evidence/historical-first.mjs');s=p.read_text(encoding='utf8').replace("historic-'+name+'.png","historic-fixed-'+name+'.png").replace("historic-narrow.json","historic-narrow-fixed.json")
s=s.replace("for(const [width,zoom] of [[390,1],[1280,2]]){await p.setViewportSize({width,height:900});const tag=zoom===2?'csszoom200':'390';","for(const [width,height,zoom] of [[390,900,1],[1280,900,2],[640,450,1]]){await p.setViewportSize({width,height});const tag=zoom===2?'csszoom200':width===640?'640x450':'390';")
s=s.replace("390 CSS viewport and desktop CSS zoom:2 simulation","390 CSS viewport, 640x450 reflow proxy and desktop CSS zoom:2 simulation")
p.write_bytes(s.encode('utf8'))
