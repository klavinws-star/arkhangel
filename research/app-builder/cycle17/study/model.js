'use strict';
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.Optic=m})(globalThis,()=>{
 const ids=c=>new Set(c.map(x=>x.id)), initial=c=>({mode:'wall',layout:'curated',filter:'',pair:[c[0].id,c[1].id],active:c[0].id,gray:false,saved:[],notes:{},zoom:1});
 function valid(c,s){const set=ids(c);return s&&['wall','compare'].includes(s.mode)&&['curated','contact'].includes(s.layout)&&typeof s.filter==='string'&&s.filter.length<=120&&Array.isArray(s.pair)&&s.pair.length===2&&new Set(s.pair).size===2&&s.pair.every(x=>set.has(x))&&set.has(s.active)&&typeof s.gray==='boolean'&&Array.isArray(s.saved)&&new Set(s.saved).size===s.saved.length&&s.saved.every(x=>set.has(x))&&s.notes&&typeof s.notes==='object'&&!Array.isArray(s.notes)&&Object.entries(s.notes).every(([k,v])=>set.has(Number(k))&&typeof v==='string'&&v.length<=2000)&&[1,2,3].includes(s.zoom)}
 function restore(c,raw){try{const s=JSON.parse(raw);return valid(c,s)?s:initial(c)}catch{return initial(c)}}
 function reduce(c,s,a){if(!valid(c,s))throw Error('invalid state');let n=structuredClone(s);const set=ids(c);switch(a.type){
 case 'mode':if(['wall','compare'].includes(a.value))n.mode=a.value;break;
 case 'layout':if(['curated','contact'].includes(a.value))n.layout=a.value;break; case 'filter':n.filter=String(a.value).slice(0,120);break;
 case 'select':if(set.has(a.id)){n.active=a.id;n.zoom=1}break;
 case 'pair':if(set.has(a.id)&&[0,1].includes(a.slot)){if(n.pair[1-a.slot]===a.id)n.pair.reverse();else n.pair[a.slot]=a.id;n.active=a.id;n.zoom=1}break;
 case 'swap':n.pair.reverse();break;
 case 'gray':n.gray=!n.gray;break;
 case 'zoom':if([1,2,3].includes(a.value))n.zoom=a.value;break;
 case 'save':if(set.has(a.id))n.saved=n.saved.includes(a.id)?n.saved.filter(x=>x!==a.id):[...n.saved,a.id];break;
 case 'note':if(set.has(a.id)&&typeof a.value==='string')n.notes[a.id]=a.value.slice(0,2000);break;
 case 'reset':n=initial(c);break;
 default:throw Error('unknown action')
 }if(!valid(c,n))throw Error('invalid transition');return n}
 const search=(c,q)=>{const terms=q.toLowerCase().trim().split(/\s+/).filter(Boolean);return c.filter(x=>terms.every(t=>(x.title+' '+x.artist+' '+x.date+' '+x.accession+' '+(x.ru||'')).toLowerCase().includes(t)))};
 const sample=(rgba,x,y,w,h)=>{if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||rgba.length!==w*h*4||!Number.isFinite(x)||!Number.isFinite(y))throw Error('invalid pixels');const px=Math.max(0,Math.min(w-1,Math.floor(x*w))),py=Math.max(0,Math.min(h-1,Math.floor(y*h))),i=(py*w+px)*4;return '#'+[rgba[i],rgba[i+1],rgba[i+2]].map(n=>n.toString(16).padStart(2,'0')).join('')};
 const exportStudy=(c,s)=>({schema:1,source:'Cleveland Museum of Art / CC0',pair:s.pair.map(id=>({id,sha256:c.find(x=>x.id===id).sha256})),saved:s.saved.map(id=>({id,sha256:c.find(x=>x.id===id).sha256,note:s.notes[id]||''})),notes:s.notes});
 return {initial,valid,restore,reduce,search,sample,exportStudy}
});
