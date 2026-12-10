import * as T from 'three';
import {RoundedBoxGeometry} from '../../cycle13/RoundedBoxGeometry.js';
export const config=Object.freeze({width:640,height:440,bounces:5,transmissiveBounces:2,textureSize:512,targets:[1,32,128],sceneId:'quiet-hall-02',units:'metres',camera:[1.85,1.62,4.35],look:[-.55,1.62,-2.45],fov:50});
export function createScene({plaster=null,wood=null}={}){
 const scene=new T.Scene();scene.background=new T.Color('#b6c3ce');
 const mat=(color,roughness=.85,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
 const plasterMat=mat('#ffffff',.9,0,plaster||{}),woodMat=mat(wood?'#ffffff':'#c5a17e',.86,0,wood||{}),charcoal=mat('#3b3e39',.66),warm=mat('#aa6848',.8),frame=mat('#54473d',.5),seat=mat('#6a7767',.96),paper=mat('#dfd4b8',.95);
 const meshes=[];
 const box=(name,w,h,d,x,y,z,m,r=0)=>{const o=new T.Mesh(r?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/3,h/3,d/3)):new T.BoxGeometry(w,h,d),m);o.name=name;o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;scene.add(o);meshes.push(o);return o};
 // 7.2 x 8.8 m hall, left wall aperture, open front is camera-side cutaway.
 const floor=new T.Mesh(new T.PlaneGeometry(7.2,8.8),woodMat);floor.name='floor';floor.rotation.x=-Math.PI/2;scene.add(floor);meshes.push(floor);
 box('back',7.4,3.8,.22,0,1.9,-4.5,plasterMat);
 box('right',.22,3.8,9.0,3.71,1.9,0,plasterMat);
 box('ceiling',7.4,.22,8.8,0,3.91,0,plasterMat);
 box('left-low',.22,.84,8.8,-3.71,.42,0,plasterMat);
 box('left-high',.22,.56,8.8,-3.71,3.52,0,plasterMat);
 box('left-back',.22,2.4,1.55,-3.71,2.04,-3.625,plasterMat);
 box('left-front',.22,2.4,2.35,-3.71,2.04,3.225,plasterMat);
 for(const z of [-2.84,-1.23,.4,2.04])box('window mullion',.16,2.4,.08,-3.60,2.04,z,frame,.008);
 for(const y of [.88,3.21])box('window rail',.16,.08,4.90,-3.60,y,-.4,frame,.008);
 box('window sill',.44,.09,5.12,-3.48,.87,-.4,plasterMat,.015);
 // framed reading bench under window; circulation in middle left open.
 box('bench base',.65,.34,4.6,-3.02,.17,-.55,woodMat,.025);
 for(let i=0;i<3;i++)box('bench cushion',.68,.13,1.46,-3.02,.405,-2.02+i*1.48,seat,.045);
 // bespoke low reading table and four slender legs; no intersection with bench or shelf
 box('table top',1.72,.085,.86,-1.03,.745,-.60,woodMat,.035);
 for(const x of [-1.77,-.29])for(const z of [-.92,-.28])box('table leg',.065,.70,.065,x,.35,z,frame,.01);
 // dark full-height built-in shelves on far wall, with authored spines of measured dimensions
 box('bookcase back',5.50,2.72,.12,.15,1.40,-4.24,charcoal);
 for(const y of [.12,.78,1.44,2.10,2.76])box('shelf',5.50,.075,.36,.15,y,-4.02,woodMat,.012);
 for(const x of [-2.57,-1.48,-.39,.70,1.79,2.88])box('upright',.065,2.72,.36,x,1.42,-4.02,woodMat,.009);
 const spines=['#706553','#a3977e','#6b7b76','#905e47','#d5c6a9','#454d48','#b6a48b'].map(c=>mat(c,.95));let seed=17291;function rng(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 for(let col=0;col<5;col++)for(let row=0;row<4;row++){let x=-2.48+col*1.09;for(let i=0;i<11;i++){const w=.045+.055*rng(),h=.27+.22*rng();if(x+w>-1.56+col*1.09)break;box('book',w,h,.22,x+w/2,.12+row*.66+.0375+h/2,-3.93,spines[Math.floor(rng()*spines.length)],.004);x+=w+.018} }
 // reading chair and textile seat, right of table, clear aisle in foreground
 box('chair seat',.60,.10,.55,.46,.46,-.55,warm,.045);
 box('chair back',.60,.52,.085,.46,.81,-.80,warm,.025);
 for(const x of [.23,.69])for(const z of [-.74,-.36])box('chair leg',.055,.43,.055,x,.215,z,frame,.006);
 box('table book',.28,.045,.36,-1.3,.81,-.5,paper,.007);
 box('table book cover',.29,.012,.37,-1.3,.837,-.5,warm,.003);box('open pages left',.19,.018,.27,-.88,.80,-.48,paper,.003).rotation.z=.055;box('open pages right',.19,.018,.27,-.69,.80,-.48,paper,.003).rotation.z=-.055;
 const daylight=new T.RectAreaLight('#fff3df',20,4.75,2.2);daylight.name='window daylight';daylight.position.set(-3.53,2.05,-.4);daylight.lookAt(0,1.9,-.4);scene.add(daylight);
 const fill=new T.RectAreaLight('#d4e4ff',3.3,3.4,2.6);fill.name='camera side fill';fill.position.set(.5,2.3,4.7);fill.lookAt(0,1.4,-2);scene.add(fill);
 const camera=new T.PerspectiveCamera(config.fov,config.width/config.height,.05,60);camera.position.set(...config.camera);camera.lookAt(...config.look);camera.updateMatrixWorld();scene.updateMatrixWorld(true);
 return {scene,camera,meshes,daylight,fill};
}
