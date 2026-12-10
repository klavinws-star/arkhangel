import {ssim} from '../upstream/ssim/runtime/index.mjs';
import {MAX_PIXELS,compareContext} from './visual-diff.mjs';
export const PROFILE=Object.freeze({ssim:'gaussian',windowSize:11,k1:.01,k2:.03,bitDepth:8,downsample:false,rgb2grayVersion:'matlab',map:false});
function opaque(x){if(!x||!Number.isInteger(x.width)||!Number.isInteger(x.height)||x.width<11||x.height<11||x.width*x.height>MAX_PIXELS||!(x.data instanceof Uint8Array||x.data instanceof Uint8ClampedArray)||x.data.length!==x.width*x.height*4)throw Error('SSIM requires valid RGBA, at least 11 pixels per axis and <=4M pixels');
 const d=new Uint8ClampedArray(x.data.length);for(let i=0;i<d.length;i+=4){const a=x.data[i+3]/255;for(let j=0;j<3;j++)d[i+j]=Math.round(x.data[i+j]*a+255*(1-a));d[i+3]=255}return {width:x.width,height:x.height,data:d}
}
export function structuralSimilarity(a,b,{contextA,contextB}={}){
 const x=opaque(a),y=opaque(b);if(x.width!==y.width||x.height!==y.height)throw Error('dimensions differ; do not resize');
 const result=ssim(x,y,PROFILE);if(!Number.isFinite(result.mssim))throw Error('nonfinite SSIM');
 const context=compareContext(contextA,contextB);
 if(context.status==='manual_review_required'&&(Math.round(contextA.viewportWidth*contextA.dpr)!==x.width||Math.round(contextA.viewportHeight*contextA.dpr)!==x.height)){context.status='blocked';context.mismatches.push('captureDimensions')}
 return {metric:'ssim',score:result.mssim,profile:{...PROFILE},background:'#ffffff',width:x.width,height:x.height,context,automaticApproval:false};
}
