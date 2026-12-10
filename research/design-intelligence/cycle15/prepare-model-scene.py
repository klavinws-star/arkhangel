from pathlib import Path
import shutil
r=Path(__file__).parent;lab=r.parent;d=r/'scene';d.mkdir(exist_ok=True)
p=lab/'cycle14/scene/index.html';s=p.read_text(encoding='utf8').replace('../upstream/','../../cycle14/upstream/');(d/'index.html').write_bytes(s.encode())
p=lab/'cycle14/scene/render.mjs';s=p.read_text(encoding='utf8').replace("'../upstream/three-gpu-pathtracer","'../../cycle14/upstream/three-gpu-pathtracer").replace("import {createScene,config} from './scene.mjs';","import {createScene,config as baseConfig} from '../../cycle14/scene/scene.mjs';import {GLTFLoader} from '../upstream/three/examples/jsm/loaders/GLTFLoader.js';const config={...baseConfig,sceneId:'quiet-hall-03-cc0-chair',targets:[1,32,128,256]};").replace("'./materials/'","'../../cycle14/scene/materials/'")
needle=" const environment=new GradientEquirectTexture();"
assert s.count(needle)==1
s=s.replace(needle,""" const old=meshes.filter(o=>o.name.startsWith('chair '));for(const o of old){scene.remove(o);meshes.splice(meshes.indexOf(o),1)}
 const gltf=await new GLTFLoader().loadAsync('../model/painted_wooden_chair_01_1k.gltf');const chair=gltf.scene;chair.updateMatrixWorld(true);const original=new T.Box3().setFromObject(chair),size=original.getSize(new T.Vector3());if(![size.x,size.y,size.z].every(x=>Number.isFinite(x)&&x>0))throw Error('invalid model bounds');const group=new T.Group();group.add(chair);group.scale.setScalar(.96/size.y);group.rotation.y=.18;group.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(group),center=bounds.getCenter(new T.Vector3());group.position.set(.46-center.x,-bounds.min.y,-.55-center.z);scene.add(group);group.updateMatrixWorld(true);chair.traverse(o=>{if(o.isMesh){meshes.push(o);o.castShadow=o.receiveShadow=true}});const finalBounds=new T.Box3().setFromObject(group);const modelInfo={source:'Poly Haven painted_wooden_chair_01',removed:old.length,originalSize:size.toArray(),finalMin:finalBounds.min.toArray(),finalMax:finalBounds.max.toArray(),meshCount:meshes.length};
 const environment=new GradientEquirectTexture();""")
s=s.replace("meshes:meshes.length,width:config.width","meshes:meshes.length,modelInfo,width:config.width")
s=s.replace("window.runDenoise=()=>{if(pt.samples<128)","window.runDenoise=(threshold)=>{if(![.1,.3].includes(threshold))throw Error('threshold');if(pt.samples<256)").replace("threshold:.10","threshold")
(d/'render.mjs').write_bytes(s.encode())
p=lab/'cycle14/render-run.mjs';s=p.read_text(encoding='utf8')
s=s.replace("'cycle14/scene/index.html','cycle14/scene/scene.mjs','cycle14/scene/render.mjs'","'cycle15/scene/index.html','cycle14/scene/scene.mjs','cycle15/scene/render.mjs','cycle15/upstream/three/examples/jsm/loaders/GLTFLoader.js','cycle15/upstream/three/examples/jsm/utils/BufferGeometryUtils.js',...JSON.parse(fs.readFileSync(path.join(root,'evidence/model.json'),'utf8')).files.map(x=>'cycle15/model/'+x.file)")
s=s.replace("+'/cycle14/scene/index.html'","+'/cycle15/scene/index.html'").replace("for(const n of [1,32,128])","for(const n of [1,32,128,256])").replace("ext==='.jpg'?'image/jpeg':'text/javascript'","ext==='.jpg'?'image/jpeg':ext==='.gltf'?'model/gltf+json':ext==='.bin'?'application/octet-stream':'text/javascript'")
s=s.replace("const denoise=await p.evaluate(()=>window.runDenoise()),file='hall-'+run+'-denoised.png'","for(const threshold of [.1,.3]){const denoise=await p.evaluate(t=>window.runDenoise(t),threshold),file='hall-'+run+'-denoised-'+String(threshold).replace('.','')+'.png'")
s=s.replace("console.log('DENOISED',records.at(-1).sha256)","console.log('DENOISED',threshold,records.at(-1).sha256)}")
(r/'render-run.mjs').write_bytes(s.encode())
# move only newly generated evidence from historical runner into cycle15, preserve all committed files
for p in (lab/'cycle14/evidence').glob('*cycle015-01*'):
 assert not (r/'evidence'/p.name).exists()
 shutil.move(p,r/'evidence'/p.name)
