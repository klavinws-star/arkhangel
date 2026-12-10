'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
// Static art extraction, not DOM/browser test. Minimal write-only DOM captures actual SVG nodes.
const dir=__dirname,tag=process.argv[2]||'before',M=require('./map/model.js');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
class Node{constructor(name){this.name=name;this.attrs={};this.children=[];this.style={};this._text='';this.checked=false;this.disabled=false;this.hidden=false;}setAttribute(k,v){this.attrs[k]=String(v)}append(...nodes){this.children.push(...nodes)}replaceChildren(){this.children=[];this._text=''}set textContent(v){this._text=String(v);this.children=[]}get textContent(){return this._text}toString(){const attrs=Object.entries(this.attrs).map(([k,v])=>' '+k+'="'+escape(v)+'"').join('');return '<'+this.name+attrs+'>'+escape(this._text)+this.children.map(n=>n.toString()).join('')+'</'+this.name+'>'}}
const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new Node('g'));return nodes.get(id)};
const sandbox={Model:M,document:{getElementById:get,createElement:n=>new Node(n),createElementNS:(_,n)=>new Node(n)},localStorage:{getItem:()=>null},window:{addEventListener:()=>{}},console};
vm.runInNewContext(fs.readFileSync(path.join(dir,'map/app.js'),'utf8'),sandbox,{timeout:3000});
let art=fs.readFileSync(path.join(dir,'map/index.html'),'utf8').match(/<svg id="map"[\s\S]*?<\/svg>/)[0];
art=art.replace('<svg id="map"','<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="500" id="map"');
for(const id of ['terrain','trails','markers'])art=art.replace('<g id="'+id+'"></g>','<g id="'+id+'">'+get(id).children.map(n=>n.toString()).join('')+'</g>');
art=art.replace('<g id="world">','<g id="world" transform="'+escape(get('world').attrs.transform)+'">');
art=art.replace('<polyline id="routeLine"','<polyline points="'+escape(get('routeLine').attrs.points)+'" id="routeLine"');
art=art.replace(/<defs>/,'<defs><style>text{font-family:DejaVu Sans,sans-serif}.waterlabel{font-size:13px;font-weight:650;letter-spacing:5px;fill:#456359}</style>');
fs.mkdirSync(path.join(dir,'evidence'),{recursive:true});fs.writeFileSync(path.join(dir,'evidence',tag+'-map.svg'),art);console.log('SVG nodes',get('terrain').children.length,get('trails').children.length,get('markers').children.length);console.log('Route geometry',get('routeLine').attrs.points);
