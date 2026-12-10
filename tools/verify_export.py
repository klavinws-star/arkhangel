from pathlib import Path
import hashlib,json
r=Path(__file__).resolve().parents[1]
m=json.loads((r/'SHA256SUMS.json').read_text(encoding='utf8'))
bad=[]
for n,h in m.items():
 p=(r/n).resolve()
 if not p.is_relative_to(r) or not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest()!=h:bad.append(n)
if bad:raise SystemExit('Mismatch: '+str(bad))
print('PASS: '+str(len(m))+' exported files verified')
