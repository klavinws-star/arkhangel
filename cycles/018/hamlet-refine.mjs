import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';import {NbtFile,NbtCompound,NbtList,NbtInt,NbtString} from '../015/tools/node_modules/deepslate/lib/nbt/main.js';import {Structure} from '../015/tools/node_modules/deepslate/lib/core/main.js';
const r=path.dirname(fileURLToPath(import.meta.url)),d=path.join(r,'world-design');fs.mkdirSync(d,{recursive:true});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),src=fs.readFileSync(path.resolve(r,'../017/world-design/tide_hamlet.nbt'));assert.equal(sha(src),'bc9e589bd5587a5ddbf981f992bb550aa99b78c1e83e9bccb2449f22f62723f4');
const o=NbtFile.read(src).root.toSimplifiedJson(),size=[29,10,26],cells=new Map(),key=p=>p.join(',');assert.equal(o.entities.length,0);assert.ok(o.blocks.every(b=>!b.nbt));
const state=(Name,Properties)=>({Name:'minecraft:'+Name,...(Properties?{Properties}:{})}),oak=state('oak_planks'),spruce=state('spruce_planks'),log=state('spruce_log',{axis:'y'}),stone=state('cobblestone'),lantern=state('lantern',{hanging:'true',waterlogged:'false'}),slab=state('spruce_slab',{type:'bottom',waterlogged:'false'});
function add(p,s){assert.ok(p.every((x,i)=>Number.isInteger(x)&&x>=0&&x<size[i]),'bounds '+p);assert.ok(!cells.has(key(p)),'collision '+p);cells.set(key(p),{p,s});}
let removed=0;for(const b of o.blocks){const [x,y,z]=b.pos;if(x>=21&&x<=27&&z>=3&&z<=11){removed++;continue;}add(b.pos,o.palette[b.state]);}
assert.equal(removed,161);
// Open boatwright hall. Broad entrance facing plaza, high roof and raised storage.
for(let x=21;x<=27;x++)for(let z=3;z<=11;z++)add([x,1,z],oak);
for(const x of [21,27])for(const z of [3,11])for(let y=2;y<=5;y++)add([x,y,z],log);
for(let z=3;z<=11;z++)for(let x=21;x<=27;x++)add([x,6+Math.min(x-21,27-x),z],spruce);
for(let z=4;z<=10;z++){add([27,2,z],spruce);if(z===4||z===10)add([27,3,z],spruce);}
add([25,2,4],state('crafting_table'));add([25,2,10],state('barrel',{facing:'up',open:'false'}));add([24,8,7],lantern);
// Beacon pavilion west of the existing dock, open approach and distinctive silhouette.
for(let x=8;x<=11;x++)for(let z=1;z<=4;z++)add([x,1,z],stone);
for(const x of [8,11])for(const z of [1,4])for(let y=2;y<=5;y++)add([x,y,z],log);
for(let x=8;x<=11;x++)for(let z=1;z<=4;z++)add([x,6,z],slab);
for(let x=9;x<=10;x++)for(let z=2;z<=3;z++)add([x,7,z],spruce);
add([9,5,2],lantern);
// Roof overhang removed at path intersections: all passage checks use actual occupied cells.
const walk=(x,z)=>cells.has(key([x,1,z]))&&!cells.has(key([x,2,z]))&&!cells.has(key([x,3,z]));
const q=[[14,0]],seen=new Set([key(q[0])]);assert.ok(walk(...q[0]));for(let i=0;i<q.length;i++){let [x,z]=q[i];for(let p of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]])if(!seen.has(key(p))&&walk(...p)){seen.add(key(p));q.push(p)}}
for(let p of [[6,7],[22,7],[14,18],[10,3]])assert.ok(seen.has(key(p)),'unreachable '+p);
for(let p of [[24,8,7],[9,5,2]])assert.ok(cells.has(key([p[0],p[1]+1,p[2]])),'missing lantern support');
let palette=[],rows=[];const comp=v=>new NbtCompound(new Map(Object.entries(v))),ints=v=>new NbtList(v.map(n=>new NbtInt(n)));
for(const b of cells.values()){let k=JSON.stringify(b.s),i=palette.findIndex(p=>p.k===k);if(i<0){i=palette.length;palette.push({k,s:b.s})}rows.push(comp({pos:ints(b.p),state:new NbtInt(i)}))}
const pal=new NbtList(palette.map(({s})=>comp({Name:new NbtString(s.Name),...(s.Properties?{Properties:comp(Object.fromEntries(Object.entries(s.Properties).map(([k,v])=>[k,new NbtString(v)])))}:{})})));
const file=NbtFile.create({name:'',compression:'gzip'});file.root=comp({DataVersion:new NbtInt(3955),size:ints(size),palette:pal,blocks:new NbtList(rows),entities:new NbtList()});const dest=path.join(d,'tide_hamlet_refined.nbt');fs.writeFileSync(dest,file.write());const round=Structure.fromNbt(NbtFile.read(fs.readFileSync(dest)).root);assert.deepEqual(round.getSize(),size);assert.equal(round.getBlocks().length,cells.size);
const result={sourceSHA256:sha(src),sha256:sha(fs.readFileSync(dest)),size,blocks:cells.size,replacedBlocks:removed,palette:palette.length,connectedFloorCells:seen.size,reachable:['net_menders','boatwright','common_house','beacon_pavilion'],scope:'actual Deepslate NBT read/write; differentiated boatwright and beacon pavilion, sparse flat placement candidate, no terrain or live nav/placement'};fs.writeFileSync(path.join(r,'hamlet-refined.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
