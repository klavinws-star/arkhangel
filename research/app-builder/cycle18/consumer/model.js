'use strict';
(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else root.WindowStory=v})(globalThis,()=>{
 const initial=c=>({chapter:c[0].id,read:[],saved:[],font:1,mode:'scene'});
 function valid(c,s){const ids=c.map(x=>x.id),set=new Set(ids);return !!s&&set.has(s.chapter)&&['scene','index'].includes(s.mode)&&[1,1.25,1.5].includes(s.font)&&['read','saved'].every(k=>Array.isArray(s[k])&&new Set(s[k]).size===s[k].length&&s[k].every(x=>set.has(x)))}
 function restore(c,raw){try{const s=JSON.parse(raw);return valid(c,s)?s:initial(c)}catch{return initial(c)}}
 function reduce(c,s,a){if(!valid(c,s))throw Error('invalid state');let n=structuredClone(s),i=c.findIndex(x=>x.id===s.chapter);switch(a.type){
 case 'next':n.chapter=c[Math.min(c.length-1,i+1)].id;break;
 case 'prev':n.chapter=c[Math.max(0,i-1)].id;break;
 case 'jump':if(c.some(x=>x.id===a.id))n.chapter=a.id;break;
 case 'read':case 'saved':n[a.type]=n[a.type].includes(n.chapter)?n[a.type].filter(x=>x!==n.chapter):[...n[a.type],n.chapter];break;
 case 'font':if([1,1.25,1.5].includes(a.value))n.font=a.value;break;
 case 'mode':if(['scene','index'].includes(a.value))n.mode=a.value;break;
 default:throw Error('unknown action')
 }return n}
 return {initial,valid,restore,reduce}
});
