'use strict';
// A static-only loopback host; all journal data stays in browser IndexedDB.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const routes=new Map([['/',['index.html','text/html']],['/index.html',['index.html','text/html']],['/style.css',['style.css','text/css']],['/app.js',['app.js','text/javascript']],['/seed.json',['seed.json','application/json']]]);
function createServer(){return http.createServer((req,res)=>{
 const addr=res.socket.localPort;
 if(req.headers.host!=='127.0.0.1:'+addr){res.writeHead(403);return res.end('Loopback only')}
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Allow':'GET, HEAD'});return res.end()}
 const url=new URL(req.url,'http://127.0.0.1'),file=routes.get(url.pathname);if(!file){res.writeHead(404);return res.end('Not found')}
 const data=fs.readFileSync(path.join(__dirname,file[0]));
 res.writeHead(200,{'Content-Type':file[1]+'; charset=utf-8','Content-Length':data.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer'});
 res.end(req.method==='HEAD'?undefined:data)
})}
if(require.main===module){
 const port=Number(process.argv[2]||8769);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid local port');
 const server=createServer();server.on('error',e=>{console.error('Не удалось запустить локальный журнал: '+e.code);process.exitCode=1});server.listen(port,'127.0.0.1',()=>console.log('След: http://127.0.0.1:'+port+'  (Ctrl+C — остановить)'))
}
module.exports={createServer};