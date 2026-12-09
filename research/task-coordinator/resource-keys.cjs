'use strict';
// Logical, host-assigned workspace namespace, NOT an arbitrary OS path.
// All physical roots and aliases must be resolved by a trusted host first.
function normalizeResource(key){
 if(typeof key!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/.test(key))throw Error('invalid resource');
 if(!/^fs:/i.test(key))return key;
 const parts=key.slice(3).toLowerCase().split('/');
 if(!parts.length||parts.some(p=>!(/^[a-z0-9][a-z0-9._-]{0,63}$/).test(p)||p.endsWith('.')||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/.test(p)))throw Error('invalid logical filesystem resource');
 return 'fs:'+parts.join('/');
}
function conflicts(a,b){
 if(a===b)return true;
 return a.startsWith('fs:')&&b.startsWith('fs:')&&(a.startsWith(b+'/')||b.startsWith(a+'/'));
}
module.exports={normalizeResource,conflicts};
