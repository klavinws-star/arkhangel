'use strict';
(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else root.StudioModel=v})(globalThis,()=>{
 const copy=structuredClone,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),keys=(x,n)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===n.slice().sort().join(',');
 function settings(seed,s){return keys(s,['finish','angle','roughness','light','scale'])&&seed.finishes.some(x=>x.id===s.finish)&&seed.angles.some(x=>x.id===s.angle)&&Object.entries(seed.bounds).every(([k,[lo,hi,step]])=>Number.isInteger(s[k])&&s[k]>=lo&&s[k]<=hi&&(s[k]-lo)%step===0)}
 function project(seed,p){return keys(p,['settings','shots','next'])&&settings(seed,p.settings)&&Array.isArray(p.shots)&&p.shots.length<=12&&Number.isInteger(p.next)&&p.next>=1&&p.next<=100000&&new Set(p.shots.map(x=>x.id)).size===p.shots.length&&p.shots.every(x=>keys(x,['id','settings'])&&Number.isInteger(x.id)&&x.id>=1&&x.id<p.next&&settings(seed,x.settings))}
 function valid(seed,s){return keys(s,['project','history','future','mode'])&&project(seed,s.project)&&['stage','bench'].includes(s.mode)&&['history','future'].every(k=>Array.isArray(s[k])&&s[k].length<=30&&s[k].every(p=>project(seed,p)))}
 const initial=seed=>({project:{settings:copy(seed.settings),shots:[],next:1},history:[],future:[],mode:'stage'});
 function commit(seed,s,p){if(!valid(seed,s)||!project(seed,p))throw Error('invalid project');if(eq(s.project,p))return s;return {...s,project:copy(p),history:[...s.history,copy(s.project)].slice(-30),future:[]}}
 function change(seed,s,k,v){if(!Object.hasOwn(seed.settings,k))throw Error('unknown parameter');return commit(seed,s,{...s.project,settings:{...s.project.settings,[k]:v}})}
 function save(seed,s){const p=s.project;if(p.shots.length>=12||p.next>=100000)throw Error('variant limit');return commit(seed,s,{...p,shots:[...p.shots,{id:p.next,settings:copy(p.settings)}],next:p.next+1})}
 function select(seed,s,id){const x=s.project.shots.find(x=>x.id===id);if(!x)throw Error('unknown variant');return commit(seed,s,{...s.project,settings:copy(x.settings)})}
 function remove(seed,s,id){if(!s.project.shots.some(x=>x.id===id))throw Error('unknown variant');return commit(seed,s,{...s.project,shots:s.project.shots.filter(x=>x.id!==id)})}
 function undo(s){return !s.history.length?s:{...s,project:copy(s.history.at(-1)),history:s.history.slice(0,-1),future:[copy(s.project),...s.future].slice(0,30)}}
 function redo(s){return !s.future.length?s:{...s,project:copy(s.future[0]),history:[...s.history,copy(s.project)].slice(-30),future:s.future.slice(1)}}
 function envelope(seed,s){return {schema:1,source:seed.source,state:copy(s)}}
 function read(seed,raw){if(typeof raw!=='string'||raw.length>500000)throw Error('file size');const x=JSON.parse(raw);if(!keys(x,['schema','source','state'])||x.schema!==1||!eq(x.source,seed.source)||!valid(seed,x.state))throw Error('incompatible project');return x.state}
 return {settings,project,valid,initial,change,save,select,remove,undo,redo,envelope,read};
});