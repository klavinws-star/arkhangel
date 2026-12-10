'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),sha=b=>createHash('sha256').update(b).digest('hex');
const pins={'../upstream/design-render.mjs':'7c102b4687d6b0888a8f8ceab2d0aa1e343ddd33ed97a066f6e6246729161c16','../upstream/three/RoomEnvironment.js':'e21f41b7ef2016f2984a5d27850b42dffa797a6a194a138e288b06576d765a7b','../upstream/three/three.module.js':'76dea8151bc9352aef3528b4262e249b2604f62543828328db978d060d61a495','../upstream/three/LICENSE':'852e0e8699169bf9f6fdc6bda3e682d078dcbc738b5d33e74df594721bff271d'};
for(const [p,h] of Object.entries(pins))assert.equal(sha(fs.readFileSync(p)),h,p);
let s=fs.readFileSync('../upstream/design-render.mjs','utf8');
function sub(a,b){assert.equal(s.split(a).length,2,a);s=s.replace(a,()=>b)}
sub("import * as T from 'three';import {RoomEnvironment} from './upstream/three/RoomEnvironment.js';","import * as T from '../upstream/three/three.module.js';import {RoomEnvironment} from './room.mjs';");
sub('try{','export function createStudio(target){');
sub('renderer.setSize(1000,1000)','renderer.setSize(720,720)');
sub('document.body.appendChild(renderer.domElement)','target.appendChild(renderer.domElement)');
sub('key.shadow.mapSize.set(2048,2048)','key.shadow.mapSize.set(1024,1024)');
sub('curve.getPoints(260)','curve.getPoints(160)');sub('LatheGeometry(profile,192)','LatheGeometry(profile,128)');
const i=s.indexOf('window.renderFrame=');assert.ok(i>0);
s=s.slice(0,i)+String.raw`
let last=null;
const render=(settings,finish)=>{
 mat.color.set(finish.color);mat.roughness=settings.roughness/100;mat.roughnessMap=null;mat.map=colorMap;mat.needsUpdate=true;mat.clearcoat=.035;mat.bumpScale=.018;mat.envMapIntensity=.67;floor.visible=false;sweep.visible=true;sweep.material.color.set(finish.background);scene.background.set(finish.background);key.intensity=1.8*settings.light/100;key.shadow.radius=5;fill.intensity=.95;renderer.toneMappingExposure=1;vessel.scale.setScalar(settings.scale/100);foot.scale.setScalar(settings.scale/100);camera.position.set(...(settings.angle==='detail'?[2.5,4.5,3.0]:settings.angle==='profile'?[5.5,1.8,2.1]:[3.5,2.85,5.25]));camera.lookAt(0,settings.angle==='detail'?1.68:1.16,0);vessel.rotation.y=.3;renderer.render(scene,camera);last={engine:T.REVISION,triangles:renderer.info.render.triangles,width:renderer.domElement.width,height:renderer.domElement.height,settings:{...settings}};return last;
};
return {canvas:renderer.domElement,render,info:()=>last};
}
`;
fs.writeFileSync('scene.mjs',s);
let room=fs.readFileSync('../upstream/three/RoomEnvironment.js','utf8');assert.equal(room.split("from 'three'").length,2);room=room.replace("from 'three'","from '../upstream/three/three.module.js'");fs.writeFileSync('room.mjs',room);
fs.writeFileSync('../evidence/source-pins.json',JSON.stringify({pins,designBlob:'8f7e386a9cea9c1d2fb87fffd00e6bf270f9cd83',designRevision:'790fb4d15c95b9007550de8afdc17a02a0d84a78',threeRevision:'d04539a76736ff500cae883d6a38b3dd8643c548',roomBlob:'f51f72b2294bcd7f2627aab7acb5fafaacfd9ec4',licenseBlob:'d07e209686512b9ac93d7df5481a4a6f622093e7',adaptedSha256:sha(fs.readFileSync('scene.mjs')),roomAdaptedSha256:sha(fs.readFileSync('room.mjs'))},null,2)+'\n');
