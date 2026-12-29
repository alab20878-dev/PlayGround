const http=require('http'),fs=require('fs'),path=require('path');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
http.createServer((q,r)=>{let u=q.url==='/'?'index.html':q.url.slice(1).split('?')[0];let f=path.join(process.cwd(),u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end('Not found')}else{r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)}})}).listen(process.env.PORT||3002,'0.0.0.0',()=>console.log('Server 3002'));
