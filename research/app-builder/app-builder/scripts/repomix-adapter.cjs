'use strict';
// Adapted from Repomix src/core/file/filePathSort.ts and src/shared/asyncMap.ts
// commit 597d8773d6e8dd21203df1da02b9f17b957a4dd9. Copyright 2024 Kazuki Yamada.
// MIT license and exact TypeScript originals in ../upstream/repomix.
// Changes: CJS, fixed ordinal ordering instead of locale-dependent comparison,
// bounded worker stop/drain on error (first observed error, no new work after it).
function sortPaths(filePaths){
 const decorated=filePaths.map(p=>({original:p,parts:p.replaceAll('\\','/').split('/')}));
 decorated.sort((a,b)=>{
  const partsA=a.parts,partsB=b.parts;
  for(let i=0;i<Math.min(partsA.length,partsB.length);i++){
   if(partsA[i]!==partsB[i]){
    const isLastA=i===partsA.length-1,isLastB=i===partsB.length-1;
    if(!isLastA&&isLastB)return -1;
    if(isLastA&&!isLastB)return 1;
    return partsA[i]<partsB[i]?-1:1;
   }
  }
  return partsA.length-partsB.length;
 });
 return decorated.map(d=>d.original);
}
async function mapWithConcurrency(items,concurrency,fn){
 if(!Number.isInteger(concurrency)||concurrency<1||concurrency>8)throw Error('Invalid concurrency cap');
 const results=Array.from({length:items.length});let nextIndex=0,failed=false,error;
 const worker=async()=>{while(!failed){const index=nextIndex++;if(index>=items.length)return;try{results[index]=await fn(items[index],index)}catch(e){if(!failed){failed=true;error=e}}}};
 await Promise.all(Array.from({length:Math.min(concurrency,items.length)},()=>worker()));
 if(failed)throw error;
 return results;
}
module.exports={sortPaths,mapWithConcurrency};
