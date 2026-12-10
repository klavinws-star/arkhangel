import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {createRequire} from 'node:module';
const r=path.dirname(fileURLToPath(import.meta.url)),dest=path.join(r,'exhibition','images');fs.mkdirSync(dest,{recursive:true});
const require=createRequire(import.meta.url),{jpegjs}=require('D:/ArkhangelDevelopment/release-qa/node_modules/playwright-core/lib/utilsBundle.js'),records=[];
for(const [id,key] of [[24645,'wave'],[87008,'storm'],[3652,'bridge']]){
 const endpoint='https://api.artic.edu/api/v1/artworks/'+id+'?fields=id,title,artist_display,date_display,medium_display,dimensions,credit_line,is_public_domain,image_id';
 const res=await fetch(endpoint);if(!res.ok)throw Error('metadata '+res.status);const j=await res.json(),d=j.data;if(d.id!==id||d.is_public_domain!==true||!d.image_id||!d.artist_display.includes('Hokusai'))throw Error('rights/identity mismatch');
 const url='https://www.artic.edu/iiif/2/'+d.image_id+'/full/1200,/0/default.jpg';
 const im=await fetch(url);if(!im.ok||!im.headers.get('content-type')?.includes('image/jpeg'))throw Error('image response');const buf=Buffer.from(await im.arrayBuffer());if(buf.length>5*1024*1024)throw Error('image too large');
 const decoded=jpegjs.decode(buf,{useTArray:true,maxMemoryUsageInMB:64,maxResolutionInMP:4});if(decoded.width!==1200||decoded.height<1)throw Error('unexpected dimensions');
 fs.writeFileSync(path.join(dest,key+'.jpg'),buf);records.push({key,metadata:d,metadataURL:endpoint,imageURL:url,sourcePage:'https://www.artic.edu/artworks/'+id,rights:'Public domain per Art Institute of Chicago API; CC0 Open Access',width:decoded.width,height:decoded.height,bytes:buf.length,sha256:createHash('sha256').update(buf).digest('hex')});
}
fs.writeFileSync(path.join(r,'evidence','artworks.json'),JSON.stringify(records,null,2));console.log(JSON.stringify(records,null,2));
