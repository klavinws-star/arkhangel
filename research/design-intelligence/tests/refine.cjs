const fs=require('node:fs'),path=require('node:path');
const f=path.resolve(__dirname,'../demo/index.html');let s=fs.readFileSync(f,'utf8');
const before=path.resolve(__dirname,'../demo/evidence/before-source.html');
if(fs.existsSync(before))throw Error('already refined');fs.copyFileSync(f,before);
function replace(a,b){if(!s.includes(a))throw Error('missing '+a);s=s.replace(a,b)}
replace('<div class="presets"><h3>Готовые сочетания</h3>','<details class="presets" id="presets" open><summary>Готовые сочетания</summary>');
replace('Мягкий серый</button></div></div>','Мягкий серый</button></details></div>');
replace('<span>21:1</span></div></div><div class="checks">','<span>21:1</span></div><div class="export"><button class="primary" id="copy">Копировать CSS</button><span id="copyStatus" role="status"></span></div></div><div class="checks">');
replace('</a>.</p><div class="export"><button class="primary" id="copy">Копировать CSS</button><span id="copyStatus" role="status"></span></div></div>','</a>.</p></div>');
replace('const valid=s=>','if(matchMedia("(max-width:600px)").matches)$("presets").open=false;\nconst valid=s=>');
replace('</style>','.presets summary{font-weight:600;font-size:14px;cursor:pointer;margin-bottom:8px}.presets summary:focus-visible{outline:3px solid #b34400;outline-offset:3px}.ratio .export{align-items:stretch;margin-top:16px}.ratio .primary{width:100%;min-height:44px}.ratio #copyStatus{font-size:12px}.error:empty{display:none}.intro{padding-top:30px;padding-bottom:24px}.preview{min-height:290px;padding-top:26px;padding-bottom:26px}.preview h3{margin:12px 0 8px;font-size:clamp(42px,5.6vw,76px)}.controls{padding-top:22px;padding-bottom:20px}.footrow{padding-bottom:18px}.field{margin-bottom:14px}.presets{margin-top:16px;padding-top:12px}@media(max-width:600px){.intro{padding:18px 0 16px}.intro p{font-size:14px}.intro h1{font-size:30px}.controls{padding:15px 18px}.controls h2{margin-bottom:12px}.field{margin-bottom:12px}.preview{min-height:220px;padding:18px 22px}.preview h3{font-size:42px}.preview footer{margin-top:13px}.ratio{padding:18px 20px}.ratio .export{margin-top:10px}.presets:not([open]) summary{margin-bottom:0}}</style>');
fs.writeFileSync(f,s);
