from pathlib import Path
import shutil
r=Path(__file__).parent
p=r/'render.mjs';shutil.copyfile(p,r/'evidence/before-render.mjs')
s=p.read_text(encoding='utf-8')
s=s.replace('const mat=new T.MeshPhysicalMaterial',"""const tone=document.createElement('canvas');tone.width=tone.height=1024;const tc=tone.getContext('2d'),ti=tc.createImageData(1024,1024);for(let y=0;y<1024;y++)for(let x=0;x<1024;x++){let v=223+9*Math.sin(x*.019+y*.017)+7*Math.cos(y*.12)+9*(rng()-.5);if(rng()<.024)v-=55+35*rng();const k=(y*1024+x)*4;ti.data[k]=ti.data[k+1]=ti.data[k+2]=v;ti.data[k+3]=255}tc.putImageData(ti,0,0);const colorMap=new T.CanvasTexture(tone);colorMap.colorSpace=T.SRGBColorSpace;colorMap.wrapS=T.RepeatWrapping;colorMap.repeat.set(2,1);
const sweepPoints=[[20,0],[-4,0],[-5,.18],[-5.8,.65],[-6.3,1.4],[-6.5,2.4],[-6.5,14]];const sweepGeo=new T.BufferGeometry(),vv=[],ii=[];for(let i=0;i<sweepPoints.length;i++){const [z,y]=sweepPoints[i];vv.push(-30,y,z,30,y,z);if(i>0){const a=(i-1)*2;ii.push(a,a+1,a+2,a+1,a+3,a+2)}}sweepGeo.setAttribute('position',new T.Float32BufferAttribute(vv,3));sweepGeo.setIndex(ii);sweepGeo.computeVertexNormals();const sweep=new T.Mesh(sweepGeo,new T.MeshStandardMaterial({color:'#a79b88',roughness:1,side:T.DoubleSide}));sweep.receiveShadow=true;sweep.visible=false;scene.add(sweep);
const mat=new T.MeshPhysicalMaterial""")
s=s.replace("mat.color.set(clay?'#874a32':'#b0aa91');mat.roughness=clay?.55:.39;mat.clearcoat=clay?.08:.22;", "mat.color.set(clay?'#8a4930':'#a7a48a');mat.roughness=revision?(clay?.72:.69):(clay?.55:.39);mat.roughnessMap=revision?null:grain;mat.map=revision?colorMap:null;mat.needsUpdate=true;mat.clearcoat=revision?.035:(clay?.08:.22);floor.visible=!revision;sweep.visible=revision;")
s=s.replace("key.intensity=revision?2.45:3.3;fill.intensity=revision?.85:.6;", "key.intensity=revision?1.8:3.3;key.shadow.radius=revision?5:1;fill.intensity=revision?.95:.6;mat.envMapIntensity=revision?.67:.85;")
s=s.replace("[3.1,4.2,3.8]:[4.4,3.1,6.0]", "[2.5,4.5,3.0]:[3.5,2.85,5.25]")
p.write_bytes(s.encode('utf8'))
