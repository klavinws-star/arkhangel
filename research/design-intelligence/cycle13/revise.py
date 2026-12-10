from pathlib import Path
r=Path(__file__).parent
p=r/'render.mjs';s=p.read_text(encoding='utf8')
s=s.replace("import * as T from 'three';","import * as T from 'three';import {RoundedBoxGeometry} from './RoundedBoxGeometry.js';")
s=s.replace("camera.position.set(4.0,3.2,8.4);camera.lookAt(0,1.05,0)","camera.position.set(3.2,3.05,7.15);camera.lookAt(0,1.12,0)").replace("target:[0,1.05,0]","target:[0,1.12,0]")
s=s.replace("key.shadow.normalBias=.012","key.shadow.normalBias=.004")
s=s.replace("const floor=mesh(new T.PlaneGeometry(200,200),material(stone,.98,.004),0,0,0);floor.rotation.x=-Math.PI/2;floor.castShadow=false;const wall=mesh(new T.PlaneGeometry(40,20),material(stone,1,.003),0,9,-4.5);wall.castShadow=false;", """const plaster=noiseTexture([170,158,143],18,0);plaster.repeat.set(18,9);const floorMap=noiseTexture([175,160,139],15,0);floorMap.repeat.set(55,55);
const floor=mesh(new T.PlaneGeometry(200,200),material(floorMap,.98,.001),0,0,0);floor.rotation.x=-Math.PI/2;floor.castShadow=false;const wall=mesh(new T.PlaneGeometry(40,20),material(plaster,1,.001),0,9,-4.5);wall.castShadow=false;""")
s=s.replace("new T.BoxGeometry(w,h,d)","new RoundedBoxGeometry(w,h,d,3,Math.min(.035,h*.25))")
s=s.replace("material(stone,.89,.009)","material(noiseTexture([157,147,130],21,.003),.92,.004)")
s=s.replace("),.58,-.74,1.0,1)","),1.68,-.78,1.0,1)")
s=s.replace("),.98,.49,.95,2)","),.62,.55,.95,2)")
s=s.replace("),-.94,-.39,1.13,0)","),-.88,-.43,1.13,0)")
s=s.replace("renderer.toneMappingExposure=warm?.94:1.02","renderer.toneMappingExposure=warm?.84:.99")
s=s.replace("key.intensity=warm?2.45:2.55","key.intensity=warm?2.75:2.55")
s=s.replace("fill.intensity=warm?.42:.72","fill.intensity=warm?.25:.52")
p.write_bytes(s.encode('utf8'))
p=r/'render-run.mjs';s=p.read_text(encoding='utf8').replace("const files={","const files={'/cycle13/RoundedBoxGeometry.js':['cycle13/RoundedBoxGeometry.js','text/javascript'],")
p.write_bytes(s.encode('utf8'))
