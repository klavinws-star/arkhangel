// Stable explicit selector contract; use page.evaluate(captureGeometry, selectors).
export function captureGeometry(selectors){
 if(!selectors||typeof selectors!=='object'||Array.isArray(selectors)||Object.keys(selectors).length>100)throw Error('invalid selectors');
 const items=Object.create(null);for(const [id,selector] of Object.entries(selectors)){
 if(typeof selector!=='string'||selector.length>300||!selector.trim())throw Error('invalid selector');
 const matches=document.querySelectorAll(selector);
 if(matches.length!==1){items[id]={status:matches.length?'duplicate':'missing',count:matches.length};continue}
 const el=matches[0],r=el.getBoundingClientRect(),s=getComputedStyle(el);if(!r.width||!r.height||s.visibility!=='visible'||s.display==='none'){items[id]={status:'hidden'};continue}
 items[id]={status:'visible',rect:{x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height},text:(el.innerText??el.textContent??'').trim().replace(/\s+/g,' '),color:s.color,fontSize:s.fontSize,lineHeight:s.lineHeight,overflowX:el.scrollWidth>el.clientWidth+1,overflowY:el.scrollHeight>el.clientHeight+1};
 }
 return {viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},pageOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,items};
}
export function compareGeometry(a,b,{contextA,contextB,tolerance=.5}={}){
 if(!Number.isFinite(tolerance)||tolerance<0||tolerance>10)throw Error('invalid tolerance');
 const matched=JSON.stringify(a.viewport)===JSON.stringify(b.viewport),contextFields=['route','state','theme','fontEnvironment'],valid=x=>x&&contextFields.every(k=>typeof x[k]==='string'&&x[k].trim());
 const contextKnown=valid(contextA)&&valid(contextB),mismatches=contextKnown?contextFields.filter(k=>contextA[k]!==contextB[k]):[];
 if(!matched)mismatches.push('viewport');
 const keys=[...new Set([...Object.keys(a.items),...Object.keys(b.items)])].sort(),items=keys.map(id=>{
 const x=a.items[id],y=b.items[id];
 if(x?.status!=='visible'||y?.status!=='visible')return {id,status:'unresolved',before:x?.status??'undeclared',after:y?.status??'undeclared'};
 const delta=Object.fromEntries(['x','y','width','height'].map(k=>[k,y.rect[k]-x.rect[k]]));
 const changes=Object.keys(delta).filter(k=>Math.abs(delta[k])>tolerance);
 for(const k of ['text','color','fontSize','lineHeight','overflowX','overflowY'])if(x[k]!==y[k])changes.push(k);
 return {id,status:changes.length?'changed':'unchanged',delta,changes,before:x,after:y};
 });
 return {status:mismatches.length?'blocked':!contextKnown?'exploratory_only':items.some(x=>x.status==='unresolved')?'blocked':'manual_review_required',mismatches,items,pageOverflow:{before:a.pageOverflow,after:b.pageOverflow},tolerance,automaticApproval:false};
}
