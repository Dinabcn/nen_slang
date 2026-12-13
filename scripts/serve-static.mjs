import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,dirname,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../dist');
if(!existsSync(resolve(root,'index.html')))throw Error('Run node scripts/build-static.mjs first.');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const server=createServer((req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'});return res.end();}
 let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);return res.end();}
 let file=resolve(root,'.'+pathname);if(file!==root&&!file.startsWith(root+sep)){res.writeHead(404);return res.end();}
 if(pathname.endsWith('/'))file=resolve(file,'index.html');
 if((!existsSync(file)||!statSync(file).isFile())&&!extname(file))file+='.html';
 const found=existsSync(file)&&statSync(file).isFile();if(!found)file=resolve(root,'404.html');
 res.writeHead(found?200:404,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(req.method==='HEAD'?'':readFileSync(file));
});
const port=Number(process.env.PORT||4317),host=process.env.HOST||'127.0.0.1';
server.listen(port,host,()=>console.log(`Static NEN catalog: http://${host}:${port}/`));
