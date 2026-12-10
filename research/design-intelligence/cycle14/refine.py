from pathlib import Path
import shutil
r=Path(__file__).parent
for n in ('scene/scene.mjs','scene/render.mjs','render-run.mjs','cpu.mjs'):
 p=r/n;shutil.copyfile(p,r/'evidence'/('initial-'+p.name))
s=(r/'scene/scene.mjs').read_text(encoding='utf8')
s=s.replace("targets:[1,32]","targets:[1,32,128]").replace("sceneId:'quiet-hall-01'","sceneId:'quiet-hall-02'").replace("camera:[2.15,1.58,5.25],look:[-.55,1.58,-2.5],fov:48","camera:[1.85,1.62,4.35],look:[-.55,1.62,-2.45],fov:50")
s=s.replace("mat('#c5a17e',.86,0,wood||{})","mat(wood?'#ffffff':'#c5a17e',.86,0,wood||{})").replace("mat('#f2efe4',.9,0,plaster||{})","mat('#ffffff',.9,0,plaster||{})")
s=s.replace("RectAreaLight('#fff0d7',14","RectAreaLight('#fff3df',20").replace("RectAreaLight('#d4e4ff',1.5","RectAreaLight('#d4e4ff',3.3")
s=s.replace("box('bench cushion',.68,.13,4.50,-3.02,.405,-.55,seat,.045);","for(let i=0;i<3;i++)box('bench cushion',.68,.13,1.46,-3.02,.405,-2.02+i*1.48,seat,.045);")
s=s.replace("i<7;i++","i<11;i++")
s=s.replace("box('table book cover',.29,.012,.37,-1.3,.837,-.5,warm,.003);","box('table book cover',.29,.012,.37,-1.3,.837,-.5,warm,.003);box('open pages left',.19,.018,.27,-.88,.80,-.48,paper,.003).rotation.z=.055;box('open pages right',.19,.018,.27,-.69,.80,-.48,paper,.003).rotation.z=-.055;")
(r/'scene/scene.mjs').write_bytes(s.encode())
p=r/'scene/render.mjs';s=p.read_text(encoding='utf8').replace('WebGLPathTracer,GradientEquirectTexture','WebGLPathTracer,GradientEquirectTexture,DenoiseMaterial').replace("scene.environmentIntensity=.25","scene.environmentIntensity=.45").replace("renderer.toneMappingExposure=1;","renderer.toneMappingExposure=1.3;")
s=s.replace("import {createScene,config} from './scene.mjs';","import {createScene,config} from './scene.mjs';import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';")
s=s.replace("window.ready=true;","""window.runDenoise=()=>{if(pt.samples<128)throw Error('not enough samples');const mat=new DenoiseMaterial({map:pt.target.texture,sigma:2.5,kSigma:1.6,threshold:.10});const quad=new FullScreenQuad(mat);renderer.setRenderTarget(null);renderer.clear();quad.render(renderer);gl.finish();mat.dispose();return {engine:'original DenoiseMaterial (smartDeNoise)',sigma:2.5,kSigma:1.6,threshold:.10,samples:pt.samples,width:config.width,height:config.height}};
 window.ready=true;""")
p.write_bytes(s.encode())
p=r/'render-run.mjs';s=p.read_text(encoding='utf8').replace("for(const n of [1,32])","for(const n of [1,32,128])").replace("console.log('SHOT',n,records.at(-1).sha256,r.elapsedMs)}","""console.log('SHOT',n,records.at(-1).sha256,r.elapsedMs)}
const denoise=await p.evaluate(()=>window.runDenoise()),file='hall-'+run+'-denoised.png',buf=await p.locator('canvas').screenshot({path:path.join(root,'evidence',file)}),d=PNG.sync.read(buf);let min=255,max=0;for(let i=0;i<d.data.length;i+=4){const x=(d.data[i]+d.data[i+1]+d.data[i+2])/3;min=Math.min(min,x);max=Math.max(max,x)}if(d.width!==640||d.height!==440||max-min<15||errors.length||logs.some(l=>l.type==='error'&&/shader|VALIDATE_STATUS|GL_INVALID/i.test(l.text)))throw Error('denoise validation');records.push({...denoise,file,min,max,sha256:createHash('sha256').update(buf).digest('hex')});console.log('DENOISED',records.at(-1).sha256)""")
p.write_bytes(s.encode())
shutil.copyfile(r/'evidence/cpu.json',r/'evidence/cpu-r163-initial.json')
