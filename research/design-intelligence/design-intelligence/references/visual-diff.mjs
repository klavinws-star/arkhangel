import pixelmatch from '../upstream/pixelmatch/index.mjs';
export const MAX_PIXELS=4000000;
const fields=['viewportWidth','viewportHeight','dpr','theme','route','state','fontEnvironment'];
export function compareContext(a,b){
  const valid=x=>x&&fields.every(k=>typeof x[k]===(['viewportWidth','viewportHeight','dpr'].includes(k)?'number':'string')&&(typeof x[k]==='number'?Number.isFinite(x[k])&&x[k]>0:x[k].trim().length>0));
  if(!valid(a)||!valid(b))return {status:'exploratory_only',mismatches:[],automaticApproval:false};
  const mismatches=fields.filter(k=>a[k]!==b[k]);
  return {status:mismatches.length?'blocked':'manual_review_required',mismatches,automaticApproval:false};
}
function verify(x){
 if(!x||!Number.isInteger(x.width)||!Number.isInteger(x.height)||x.width<1||x.height<1||x.width*x.height>MAX_PIXELS)throw Error('invalid or oversized dimensions');
 if(!(x.data instanceof Uint8Array||x.data instanceof Uint8ClampedArray)||x.data.length!==x.width*x.height*4)throw Error('invalid RGBA bytes');
}
export function compare(a,b,{threshold=.1,includeAA=false,contextA,contextB}={}){
 verify(a);verify(b);
 if(a.width!==b.width||a.height!==b.height)throw Error('dimensions differ; do not resize');
 if(typeof threshold!=='number'||!Number.isFinite(threshold)||threshold<0||threshold>1||typeof includeAA!=='boolean')throw Error('invalid comparison options');
 // Pixelmatch creates Uint32Array views; copy nonaligned input instead of silently failing.
 const align=x=>x.byteOffset%4===0?x:new Uint8Array(x);
 const mask=new Uint8ClampedArray(a.data.length),diff=new Uint8ClampedArray(a.data.length);
 const opts={threshold,includeAA,diffColor:[109,56,184],aaColor:[203,161,45]};
 const count=pixelmatch(align(a.data),align(b.data),mask,a.width,a.height,{...opts,diffMask:true});
 const second=pixelmatch(align(a.data),align(b.data),diff,a.width,a.height,opts);
 if(count!==second)throw Error('inconsistent upstream count');
 const context=compareContext(contextA,contextB);
 if(context.status==='manual_review_required'&& (Math.round(contextA.viewportWidth*contextA.dpr)!==a.width||Math.round(contextA.viewportHeight*contextA.dpr)!==a.height)){
   context.status='blocked';context.mismatches.push('captureDimensions');
 }
 return {count,total:a.width*a.height,ratio:count/(a.width*a.height),width:a.width,height:a.height,threshold,includeAA,mask,diff,context,automaticApproval:false};
}
