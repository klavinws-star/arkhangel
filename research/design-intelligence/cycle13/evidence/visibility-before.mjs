// Execute inside an authorized page: page.evaluate(inspectVisibility, selectors).
// Rectangular approximation and hit-test samples, not paint visibility or AT.
export function inspectVisibility(selectors){
 if(!selectors||typeof selectors!=='object'||Array.isArray(selectors)||Object.keys(selectors).length>100)throw Error('invalid selectors');
 const results=Object.create(null),bounds={left:0,top:0,right:innerWidth,bottom:innerHeight};
 for(const [id,selector] of Object.entries(selectors)){
 if(typeof selector!=='string'||selector.length>300||!selector.trim())throw Error('invalid selector');
 const matches=document.querySelectorAll(selector);if(matches.length!==1){results[id]={status:matches.length?'duplicate':'missing',count:matches.length};continue}
 const el=matches[0],r=el.getBoundingClientRect(),s=getComputedStyle(el);
 if(!r.width||!r.height||s.visibility!=='visible'||s.display==='none'){results[id]={status:'hidden'};continue}
 let clip={left:r.left,top:r.top,right:r.right,bottom:r.bottom},ancestors=[],opacityZero=false,complex=false;
 for(let a=el;a;a=a.parentElement){const z=getComputedStyle(a);if(Number(z.opacity)===0)opacityZero=true;if(z.clipPath!=='none'||z.transform!=='none'||z.maskImage!=='none')complex=true;if(a===el)continue;
 const br=a.getBoundingClientRect(),left=br.left+a.clientLeft,top=br.top+a.clientTop;
 if(['hidden','clip','scroll','auto'].includes(z.overflowX)){clip.left=Math.max(clip.left,left);clip.right=Math.min(clip.right,left+a.clientWidth);ancestors.push({axis:'x',tag:a.tagName,id:a.id})}
 if(['hidden','clip','scroll','auto'].includes(z.overflowY)){clip.top=Math.max(clip.top,top);clip.bottom=Math.min(clip.bottom,top+a.clientHeight);ancestors.push({axis:'y',tag:a.tagName,id:a.id})}
 }
 const area=v=>Math.max(0,v.right-v.left)*Math.max(0,v.bottom-v.top),inside={left:Math.max(clip.left,bounds.left),top:Math.max(clip.top,bounds.top),right:Math.min(clip.right,bounds.right),bottom:Math.min(clip.bottom,bounds.bottom)},original=r.width*r.height,samples=[];
 if(area(inside)>0)for(const [x,y] of [[.5,.5],[.15,.15],[.85,.15],[.15,.85],[.85,.85]]){const px=inside.left+x*(inside.right-inside.left),py=inside.top+y*(inside.bottom-inside.top),hit=document.elementFromPoint(px,py);samples.push({x:px,y:py,targetHit:!!hit&&(hit===el||el.contains(hit)),hit:hit?{tag:hit.tagName,id:hit.id}:null})}
 results[id]={status:'measured',rect:{x:r.x,y:r.y,width:r.width,height:r.height},ancestorVisibleFraction:Math.min(1,area(clip)/original),viewportVisibleFraction:Math.min(1,area(inside)/original),ancestorClips:ancestors,opacityZero,complexGeometry:complex,pointerEvents:s.pointerEvents,hitSamples:samples,nonTargetHits:samples.filter(x=>!x.targetHit).length};
 }
 return {viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},results,automaticApproval:false};
}
