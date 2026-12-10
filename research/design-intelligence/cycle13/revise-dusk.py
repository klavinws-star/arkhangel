from pathlib import Path
import shutil
r=Path(__file__).parent
for n in (1,24):shutil.copyfile(r/f'studio/images/dusk-{n}.png',r/f'evidence/early-dusk-{n}.png')
shutil.copyfile(r/'evidence/dusk-render.json',r/'evidence/early-dusk-render.json')
shutil.copyfile(r/'render.mjs',r/'evidence/early-dusk-render.mjs')
p=r/'render.mjs';s=p.read_text(encoding='utf8')
s=s.replace("const warm=mood==='dusk';key.color.set(warm?'#ffcd9c':'#fff3df');key.intensity=warm?2.75:2.55;fill.color.set(warm?'#bccfe8':'#e4e9ec');fill.intensity=warm?.25:.52;renderer.toneMappingExposure=warm?.84:.99;", "const warm=mood==='dusk';wall.material.color.set(warm?'#666d70':'#ffffff');floor.material.color.set(warm?'#7c7970':'#ffffff');slab.material.color.set(warm?'#a29a8c':'#ffffff');for(const o of [tallObj,bowlObj,smallObj])o.material.envMapIntensity=warm?.28:.5;key.color.set(warm?'#ffd0a1':'#fff3df');key.intensity=warm?3.5:2.55;fill.color.set(warm?'#9db3d4':'#e4e9ec');fill.intensity=warm?.16:.52;renderer.toneMappingExposure=warm?.87:.99;")
s=s.replace("method:'linearized display", "backgroundTint:wall.material.color.getHexString(),method:'linearized display")
p.write_bytes(s.encode('utf8'))
