from pathlib import Path
import shutil,re
r=Path(__file__).parent
for n in ('index.html','style.css','app.js'):
 p=r/'edition'/n;shutil.copyfile(p,r/'evidence'/('before-'+n))
p=r/'edition'/'index.html';s=p.read_text(encoding='utf-8')
# Source order: heading, artwork, narrative and sound controls.
m=re.search(r'(<div class="intro">.*?</p>)(<p id="story".*?</div>)(</div>)(<figure>.*?</figure>)',s)
if not m:raise ValueError("unexpected edition structure")
s=s[:m.start()]+m[1]+'</div>'+m[4]+'<div class="reading">'+m[2]+'</div>'+s[m.end():]
p.write_bytes(s.encode('utf-8'))
p=r/'edition'/'style.css';s=p.read_text(encoding='utf-8')
s+='\n.edition{align-items:start;grid-template-rows:auto 1fr;row-gap:0}.intro{grid-column:1;grid-row:1;align-self:end}.reading{grid-column:1;grid-row:2;min-width:0}.edition figure{grid-column:2;grid-row:1/3;align-self:center}.time{margin-bottom:18px}.reading .story{margin-top:0}@media(max-width:650px){.edition{gap:16px}.intro{align-self:stretch}.time{margin-bottom:0}.reading .story{margin-top:0}.edition figure{align-self:stretch}}\n'
p.write_bytes(s.encode('utf-8'))
p=r/'edition'/'app.js';s=p.read_text(encoding='utf-8')
for a,b in [
 ('gain=null,osc=null,timer=null','gain=null,osc=null,hum=null,timer=null'),
 ('try{source?.stop();osc?.stop()}catch{}for(const n of [source,osc,filter,gain])','for(const n of [source,osc])try{n?.stop()}catch{}for(const n of [source,osc,filter,hum,gain])'),
 ('source=filter=gain=osc=null','source=filter=gain=osc=hum=null'),
 ('const hum=ctx.createGain();','hum=ctx.createGain();'),
 ('a[i]=last}source=ctx.createBufferSource();','a[i]=last}const fade=Math.min(Math.floor(rate*.025),Math.floor(a.length/2));for(let i=0;i<fade;i++){const f=(i+1)/fade;a[a.length-fade+i]=a[a.length-fade+i]*(1-f)+a[0]*f}source=ctx.createBufferSource();')
]:
 if s.count(a)!=1:raise ValueError(a)
 s=s.replace(a,b)
p.write_bytes(s.encode('utf-8'))
