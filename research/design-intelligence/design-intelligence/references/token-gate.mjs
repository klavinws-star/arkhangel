// Narrow DTCG-inspired flat-path opaque sRGB subset; not a full DTCG parser.
const validPath=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(x);
export function colorFromHex(hex){
 if(typeof hex!=='string'||!/^#[0-9a-f]{6}$/i.test(hex))throw Error('opaque RGB hex required');
 return {colorSpace:'srgb',components:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),alpha:1};
}
export function resolveToken(tokens,name,stack=[]){
 if(!validPath(name)||!Object.hasOwn(tokens,name))throw Error('missing token '+name);
 if(stack.includes(name))throw Error('alias cycle '+[...stack,name].join(' -> '));
 if(stack.length>=64)throw Error('alias depth');
 const t=tokens[name];if(!t||t.$type!=='color'||!Object.hasOwn(t,'$value'))throw Error('wrong token type '+name);
 const v=t.$value;if(typeof v==='string'){
  const m=v.match(/^\{([^{}]+)\}$/);if(!m)throw Error('invalid alias '+name);
  return resolveToken(tokens,m[1],[...stack,name]);
 }
 if(!v||v.colorSpace!=='srgb'||!Array.isArray(v.components)||v.components.length!==3||!v.components.every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1)||(v.alpha!==undefined&&v.alpha!==1))throw Error('unsupported opaque sRGB token '+name);
 return [...v.components];
}
const channel=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const lum=c=>c.map(channel).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
export function contrast(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
export function gate(tokens,pairs){
 if(!tokens||typeof tokens!=='object'||Array.isArray(tokens)||Object.keys(tokens).length>256||!Array.isArray(pairs)||!pairs.length||pairs.length>128)throw Error('invalid token contract');
 const errors=[],results=[];
 for(const n of Object.keys(tokens))try{resolveToken(tokens,n)}catch(e){errors.push({token:n,error:e.message})}
 for(const p of pairs){if(!p||!validPath(p.foreground)||!validPath(p.background)||!['text','large','nontext'].includes(p.role))throw Error('invalid pair');
  const required=p.role==='text'?4.5:3;
  try{const ratio=contrast(resolveToken(tokens,p.foreground),resolveToken(tokens,p.background));results.push({...p,ratio,required,pass:ratio>=required})}catch(e){results.push({...p,required,pass:false,error:e.message})}
 }
 return {status:errors.length||results.some(x=>!x.pass)?'blocked':'manual_review_required',errors,results,automaticApproval:false};
}
export function fromGenerator(colors){
 const roles=[['foreground','background'],['on_primary','primary'],['on_secondary','secondary'],['on_accent','accent'],['card_foreground','card'],['muted_foreground','muted'],['on_destructive','destructive']];
 const tokens={};for(const k of new Set(roles.flat()))if(colors[k]){try{tokens[k]={$type:'color',$value:colorFromHex(colors[k])}}catch{tokens[k]={$type:'color',$value:colors[k]}}}
 return gate(tokens,roles.map(([foreground,background])=>({foreground,background,role:'text'})));
}