const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const routes={'/':['atlas/index.html','text/html'], '/atlas/':['atlas/index.html','text/html'], '/atlas/catalog.json':['atlas/catalog.json','application/json'], '/demo/':['demo/index.html','text/html'], '/cycle02/gallery.html':['cycle02/gallery.html','text/html']};
for(const [file,type] of Object.entries({'index.html':'text/html','agenda.html':'text/html','style.css':'text/css','data.js':'text/javascript','app.js':'text/javascript'}))routes['/cycle02/atelier/'+file]=['cycle02/atelier/'+file,type];
for(const v of ["index","agenda"])for(const w of [390,768,1280]){const n="after-"+v+"-"+w+".png";routes["/cycle02/evidence/"+n]=["cycle02/evidence/"+n,"image/png"]}
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.js":"text/javascript"}))routes["/cycle03/workspace/"+f]=["cycle03/workspace/"+f,t];
routes["/cycle03/gallery.html"]=["cycle03/gallery.html","text/html"];
for(const t of ["before","after"])for(const w of [320,390,768,1280]){const n=t+"-"+w+".png";routes["/cycle03/evidence/"+n]=["cycle03/evidence/"+n,"image/png"]}
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.js":"text/javascript"}))routes["/cycle04/exhibit/"+f]=["cycle04/exhibit/"+f,t];
routes["/cycle04/gallery.html"]=["cycle04/gallery.html","text/html"];
for(const t of ["before","after"])for(const v of ["hall","atlas"])for(const w of [320,390,768,1280]){const n=t+"-"+v+"-"+w+".png";routes["/cycle04/evidence/"+n]=["cycle04/evidence/"+n,"image/png"]}
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.js":"text/javascript","model.js":"text/javascript"}))routes["/cycle05/editor/"+f]=["cycle05/editor/"+f,t];
routes["/cycle05/gallery.html"]=["cycle05/gallery.html","text/html"];
for(const t of ["before","after"])for(const w of [320,390,768,1280]){const n=t+"-"+w+".png";routes["/cycle05/evidence/"+n]=["cycle05/evidence/"+n,"image/png"]}
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.js":"text/javascript","model.js":"text/javascript"}))routes["/cycle06/map/"+f]=["cycle06/map/"+f,t];
routes["/cycle06/gallery.html"]=["cycle06/gallery.html","text/html"];
for(const t of ["before","after"])routes["/cycle06/evidence/"+t+"-map.svg"]=["cycle06/evidence/"+t+"-map.svg","image/svg+xml"];
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.js":"text/javascript","model.js":"text/javascript","rain.svg":"image/svg+xml","dawn.svg":"image/svg+xml"}))routes["/cycle07/edition/"+f]=["cycle07/edition/"+f,t];
routes["/cycle07/gallery.html"]=["cycle07/gallery.html","text/html"];
for(const n of ["rain","dawn"])routes["/cycle07/evidence/"+n+"-before.svg"]=["cycle07/evidence/"+n+"-before.svg","image/svg+xml"];
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript","header.mjs":"text/javascript"}))routes["/cycle08/review/"+f]=["cycle08/review/"+f,t];
routes["/cycle08/gallery.html"]=["cycle08/gallery.html","text/html"];
for(const n of ["atelier-revision","atelier-final-control","fond-revision"])routes["/cycle08/evidence/"+n+"-diff.png"]=["cycle08/evidence/"+n+"-diff.png","image/png"];
for(const n of ["before-index-390","final-index-390"])routes["/cycle02/evidence/"+n+".png"]=["cycle02/evidence/"+n+".png","image/png"];
for(const n of ["references/visual-diff.mjs","upstream/pixelmatch/index.mjs"])routes["/design-intelligence/"+n]=["design-intelligence/"+n,"text/javascript"];
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript","header.mjs":"text/javascript"}))routes["/cycle09/review/"+f]=["cycle09/review/"+f,t];
for(const n of ["references/structural-similarity.mjs","references/geometry-audit.mjs",...["defaults","gaussian","gaussianSymmetric","index","options","pixels","prepare","referenceSsim","result","types","weberSsim"].map(n=>"upstream/ssim/runtime/"+n+".mjs")])routes["/design-intelligence/"+n]=["design-intelligence/"+n,"text/javascript"];
routes["/cycle09/gallery.html"]=["cycle09/gallery.html","text/html"];
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript","header.mjs":"text/javascript"}))routes["/cycle10/review/"+f]=["cycle10/review/"+f,t];
routes["/cycle10/gallery.html"]=["cycle10/gallery.html","text/html"];
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript","data.mjs":"text/javascript"}))routes["/cycle11/exhibition/"+f]=["cycle11/exhibition/"+f,t];
for(const n of ["wave","storm","fisher"])for(const suffix of ["","-detail"])routes["/cycle11/exhibition/images/"+n+suffix+".jpg"]=["cycle11/exhibition/images/"+n+suffix+".jpg","image/jpeg"];
routes["/cycle11/gallery.html"]=["cycle11/gallery.html","text/html"];
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript"}))routes["/cycle12/studio/"+f]=["cycle12/studio/"+f,t];
for(const f of ["ash-front","ash-detail","ember-front","ember-detail"])routes["/cycle12/studio/images/"+f+".png"]=["cycle12/studio/images/"+f+".png","image/png"];
routes["/cycle12/gallery.html"]=["cycle12/gallery.html","text/html"];
for(const n of ["workbench","meridian"])for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.js":"text/javascript","model.js":"text/javascript"}))routes["/cycle12/repairs/"+n+"/"+f]=["cycle12/repairs/"+n+"/"+f,t];
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript","shots.mjs":"text/javascript"}))routes["/cycle13/studio/"+f]=["cycle13/studio/"+f,t];
for(const f of ["day-1","day-24","dusk-1","dusk-24"])routes["/cycle13/studio/images/"+f+".png"]=["cycle13/studio/images/"+f+".png","image/png"];
routes["/cycle13/gallery.html"]=["cycle13/gallery.html","text/html"];
for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.js":"text/javascript"}))routes["/cycle13/repairs/fond/"+f]=["cycle13/repairs/fond/"+f,t];
for(const [f,t] of Object.entries({"board.html":"text/html","board.css":"text/css","board.mjs":"text/javascript","board-data.mjs":"text/javascript"}))routes["/cycle14/scene/"+f]=["cycle14/scene/"+f,t];
for(const f of ["hall-1","hall-32"])routes["/cycle14/scene/images/"+f+".png"]=["cycle14/scene/images/"+f+".png","image/png"];
for(const n of ["wood_floor","white_plaster_02"])for(const role of ["color","normal","roughness"]){const f="/cycle14/scene/materials/"+n+"-"+role+".jpg";routes[f]=[f.slice(1),"image/jpeg"]}
routes["/cycle14/gallery.html"]=["cycle14/gallery.html","text/html"];
for(const [f,t] of Object.entries({"board.html":"text/html","board.css":"text/css","board.mjs":"text/javascript","board-data.mjs":"text/javascript"}))routes["/cycle15/board/"+f]=["cycle15/board/"+f,t];
routes["/cycle15/evidence/hall-cycle015-01-1.png"]=["cycle15/evidence/hall-cycle015-01-1.png","image/png"];
routes["/cycle15/evidence/hall-cycle015-01-32.png"]=["cycle15/evidence/hall-cycle015-01-32.png","image/png"];
routes["/cycle15/evidence/hall-cycle015-01-128.png"]=["cycle15/evidence/hall-cycle015-01-128.png","image/png"];
routes["/cycle15/evidence/hall-cycle015-01-denoised.png"]=["cycle15/evidence/hall-cycle015-01-denoised.png","image/png"];
routes["/cycle15/evidence/hall-model01-1.png"]=["cycle15/evidence/hall-model01-1.png","image/png"];
routes["/cycle15/evidence/hall-model01-32.png"]=["cycle15/evidence/hall-model01-32.png","image/png"];
routes["/cycle15/evidence/hall-model01-128.png"]=["cycle15/evidence/hall-model01-128.png","image/png"];
routes["/cycle15/evidence/hall-model01-256.png"]=["cycle15/evidence/hall-model01-256.png","image/png"];
routes["/cycle15/evidence/hall-model01-denoised-01.png"]=["cycle15/evidence/hall-model01-denoised-01.png","image/png"];
routes["/cycle15/evidence/hall-model01-denoised-03.png"]=["cycle15/evidence/hall-model01-denoised-03.png","image/png"];
routes["/cycle15/gallery.html"]=["cycle15/gallery.html","text/html"];
const server=http.createServer((req,res)=>{const entry=req.method==='GET'&&Object.hasOwn(routes,req.url)&&routes[req.url];if(!entry){res.writeHead(404);res.end('Not found');return}try{const bytes=fs.readFileSync(path.join(__dirname,entry[0]));res.writeHead(200,{'Content-Type':entry[1]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(bytes)}catch{res.writeHead(503);res.end('Missing local asset')}});
server.on('error',e=>{console.error(e.message);process.exitCode=1});
server.listen(Number(process.env.DESIGN_PORT||0),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
