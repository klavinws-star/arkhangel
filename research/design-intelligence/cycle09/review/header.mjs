// Minimal dimension preflight before native image decode. Not a complete image validator.
const MAX=4000000;
export function dimensions(bytes,mime){
 if(!(bytes instanceof Uint8Array)||bytes.length<12||bytes.length>5*1024*1024)throw Error('invalid image bytes');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let width,height;
 if(mime==='image/png'){
  if(bytes.length<33||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||d.getUint32(8)!==13||String.fromCharCode(...bytes.slice(12,16))!=='IHDR')throw Error('invalid PNG header');
  width=d.getUint32(16);height=d.getUint32(20);
 }else if(mime==='image/jpeg'){
  if(bytes[0]!==255||bytes[1]!==216)throw Error('invalid JPEG header');
  let i=2;
  const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
  while(i<bytes.length){
   if(bytes[i++]!==255)throw Error('invalid JPEG marker');
   while(i<bytes.length&&bytes[i]===255)i++;
   const marker=bytes[i++];
   if(marker===0xd9||marker===0xda)break;
   if(marker===0xd8||marker===1||(marker>=0xd0&&marker<=0xd7))continue;
   if(i+2>bytes.length)throw Error('truncated JPEG');
   const size=d.getUint16(i);if(size<2||i+size>bytes.length)throw Error('invalid JPEG segment');
   if(sof.has(marker)){if(size<8)throw Error('invalid JPEG frame');height=d.getUint16(i+3);width=d.getUint16(i+5);break}
   i+=size;
  }
 }else throw Error('unsupported image type');
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>MAX)throw Error('invalid or oversized image dimensions');
 return {width,height};
}
