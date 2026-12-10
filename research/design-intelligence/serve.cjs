const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const routes={'/':['atlas/index.html','text/html'], '/atlas/':['atlas/index.html','text/html'], '/atlas/catalog.json':['atlas/catalog.json','application/json'], '/demo/':['demo/index.html','text/html']};
const server=http.createServer((req,res)=>{const entry=req.method==='GET'&&routes[req.url];if(!entry){res.writeHead(404);res.end('Not found');return}try{const bytes=fs.readFileSync(path.join(__dirname,entry[0]));res.writeHead(200,{'Content-Type':entry[1]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(bytes)}catch{res.writeHead(503);res.end('Missing local asset')}});
server.on('error',e=>{console.error(e.message);process.exitCode=1});
server.listen(Number(process.env.DESIGN_PORT||0),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
