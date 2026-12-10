import mod from '../upstream/colorjs/color.cjs';
import {compare,MAX_PIXELS,compareContext} from './visual-diff.mjs';
import {structuralSimilarity} from './structural-similarity.mjs';
const Color=mod.default;
export function deltaE2000(a,b,space='srgb'){
 if(!['srgb','lab'].includes(space)||![a,b].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))throw Error('invalid color');
 if(space==='srgb'&&[...a,...b].some(v=>v<0||v>255))throw Error('sRGB channel outside 0..255');
 if(space==='lab'&&[a,b].some(v=>v[0]<0||v[0]>100||Math.abs(v[1])>160||Math.abs(v[2])>160))throw Error('Lab outside supported bounds');
 const color=v=>new Color(space,space==='srgb'?v.map(x=>x/255):v);const d=color(a).deltaE(color(b),{method:'2000'});
 if(!Number.isFinite(d))throw Error('nonfinite color difference');return d;
}
function validate(x){if(!x||!Number.isInteger(x.width)||!Number.isInteger(x.height)||x.width<1||x.height<1||x.width*x.height>MAX_PIXELS||!(x.data instanceof Uint8Array||x.data instanceof Uint8ClampedArray)||x.data.length!==x.width*x.height*4)throw Error('invalid RGBA')}
export function compareRegion(a,b,region,{threshold=.1,includeAA=false,contextA,contextB}={}){
 validate(a);validate(b);if(a.width!==b.width||a.height!==b.height)throw Error('dimensions differ');
 const {x,y,width,height}=region??{};if(![x,y,width,height].every(Number.isInteger)||x<0||y<0||width<1||height<1||x+width>a.width||y+height>a.height||width*height>65536)throw Error('invalid or oversized region');
 const crop=v=>{const data=new Uint8ClampedArray(width*height*4);for(let j=0;j<height;j++)for(let i=0;i<width;i++){const src=((y+j)*v.width+x+i)*4,k=(j*width+i)*4,t=v.data[src+3]/255;for(let c=0;c<3;c++)data[k+c]=Math.round(v.data[src+c]*t+255*(1-t));data[k+3]=255}return {width,height,data}};
 const l=crop(a),r=crop(b),p=compare(l,r,{threshold,includeAA}),cache=new Map();let sum=0,max=0,above2=0;
 for(let i=0;i<l.data.length;i+=4){const c1=Array.from(l.data.subarray(i,i+3)),c2=Array.from(r.data.subarray(i,i+3)),key=c1.join(',')+'|'+c2.join(',');let d=cache.get(key);if(d===undefined){d=deltaE2000(c1,c2);if(cache.size<4096)cache.set(key,d)}sum+=d;max=Math.max(max,d);if(d>2)above2++}
 const context=compareContext(contextA,contextB);if(context.status==='manual_review_required'&&(Math.round(contextA.viewportWidth*contextA.dpr)!==a.width||Math.round(contextA.viewportHeight*contextA.dpr)!==a.height)){context.status='blocked';context.mismatches.push('captureDimensions')}
 return {region:{x,y,width,height},context,background:'#ffffff',pixel:{count:p.count,total:p.total,ratio:p.ratio,threshold,includeAA},ssim:width>=11&&height>=11?structuralSimilarity(l,r).score:null,color:{method:'CIEDE2000',mean:sum/(width*height),max,above2,threshold:2},automaticApproval:false};
}
