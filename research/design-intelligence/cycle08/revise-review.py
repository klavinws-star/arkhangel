from pathlib import Path
import shutil
r=Path(__file__).parent
for n in ('app.mjs','style.css'):
 shutil.copyfile(r/'review'/n,r/'evidence'/('before-'+n))
p=r/'review'/'app.mjs';s=p.read_text(encoding='utf-8')
for a,b in [
 ("const $=id=>", "import {dimensions} from './header.mjs';\nconst $=id=>"),
 ("for(const id of ['a','b','diff']){$(id).width=1;$(id).height=1}", "for(const id of ['a','b','diff']){$(id).width=1;$(id).height=1;$(id).closest('figure').hidden=true}"),
 ("const bitmap=await createImageBitmap(blob);", "const header=dimensions(new Uint8Array(await blob.arrayBuffer()),blob.type);const bitmap=await createImageBitmap(blob);"),
 ("if(width*height>MAX_PIXELS||width<1||height<1)", "if(width*height>MAX_PIXELS||width<1||height<1||!((width===header.width&&height===header.height)||(blob.type==='image/jpeg'&&width===header.height&&height===header.width)))"),
 ("const c=$(id);c.width=x.width;", "const c=$(id);c.closest('figure').hidden=false;c.width=x.width;"),
 ("$('diff').width=1;$('diff').height=1;", "$('diff').width=1;$('diff').height=1;$('diff').closest('figure').hidden=true;"),
]:
 if s.count(a)!=1:raise ValueError((a,s.count(a)))
 s=s.replace(a,b)
p.write_bytes(s.encode('utf-8'))
p=r/'review'/'style.css';s=p.read_text(encoding='utf-8')+'\n.proofs figure[hidden]{display:none}.proofs:has(figure[hidden]):not(:has(figure:not([hidden]))){display:none}.proofs:has(figure:last-child[hidden]){grid-template-columns:repeat(2,minmax(0,1fr))}@media(max-width:650px){.proofs:has(figure:last-child[hidden]){grid-template-columns:1fr}}\n'
p.write_bytes(s.encode('utf-8'))
p=r.parent/'serve.cjs';s=p.read_text(encoding='utf-8');a='{"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript"}';assert s.count(a)==1;s=s.replace(a,'{"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript","header.mjs":"text/javascript"}');p.write_bytes(s.encode('utf-8'))
