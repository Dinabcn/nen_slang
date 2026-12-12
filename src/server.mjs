import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {randomInt} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {openDB,root,allConcepts} from './db.mjs';
import {home,catalog,detail,collectionsPage,about,inventoryPage,layout,base,href,esc} from './views.mjs';
import {collections} from './taxonomy.mjs';
const inv=JSON.parse(readFileSync(resolve(root,'data/inventory.json'),'utf8'));
export function createApp(db=openDB()){
 const limits=new Map();const timer=setInterval(()=>limits.clear(),60000);timer.unref();
 const server=createServer((req,res)=>{try{
 const client=req.socket.remoteAddress;const n=(limits.get(client)||0)+1;limits.set(client,n);
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 if(n>600){res.writeHead(429,{'Retry-After':'60'});return res.end('Слишком много запросов. Попробуйте через минуту.');}
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'});return res.end('Method not allowed');}
 const url=new URL(req.url,'http://localhost');let path=url.pathname;
 if(base&&!path.startsWith(base+'/')&&path!==base){res.writeHead(404);return res.end('Not found');}path=path.slice(base.length)||'/';
 const send=(status,body,type='text/html; charset=utf-8')=>{res.writeHead(status,{'Content-Type':type});res.end(req.method==='HEAD'?'':body);};
 if(path.startsWith('/assets/')){let p;try{p=decodeURIComponent(path.slice(8));}catch{return send(400,'Bad path','text/plain');}const publicDir=resolve(root,'public');const file=resolve(publicDir,p);if(!file.startsWith(publicDir+sep)||!existsSync(file)||!statSync(file).isFile())return send(404,'Not found','text/plain');const types={'.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2'};if(!types[extname(file)])return send(404,'Not found','text/plain');res.setHeader('Cache-Control','public,max-age=3600');return send(200,readFileSync(file),types[extname(file)]);}
 if(path==='/health')return send(200,JSON.stringify({status:'ok',concepts:allConcepts(db).length}),'application/json');
 if(path==='/robots.txt')return send(200,`User-agent: *\nDisallow: ${base}/inventory\nSitemap: ${(process.env.PUBLIC_ORIGIN||'http://127.0.0.1:4317')}${href('/sitemap.xml')}\n`,'text/plain');
 if(path==='/sitemap.xml'){const origin=(process.env.PUBLIC_ORIGIN||'http://127.0.0.1:4317').replace(/\/$/,'');const paths=['/','/catalog','/collections','/about',...allConcepts(db).map(c=>'/term/'+c.slug),...collections.filter(t=>allConcepts(db).some(c=>c.topics.includes(t.id))).map(c=>'/collections/'+c.id)];return send(200,`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p=>`<url><loc>${esc(origin+href(p))}</loc></url>`).join('')}</urlset>`,'application/xml');}
 if(path==='/random'){const cs=allConcepts(db);res.writeHead(302,{Location:href('/term/'+cs[randomInt(cs.length)].slug),'Cache-Control':'no-store'});return res.end();}
 if(path==='/')return send(200,home(db));
 if(path==='/catalog')return send(200,catalog(db,url));
 if(path==='/collections')return send(200,collectionsPage(db));
 if(/^\/collections\/[^/]+$/.test(path)){const id=path.split('/')[2];if(collections.some(c=>c.id===id))return send(200,catalog(db,url,id));}
 if(path.startsWith('/term/')){const c=allConcepts(db).find(c=>c.slug===path.slice(6));if(c)return send(200,detail(db,c));}
 if(path==='/about')return send(200,about());
 if(path==='/inventory')return send(200,inventoryPage(inv));
 return send(404,layout('Страница не найдена',`<section class="wrap section"><h1>Кажется, мы потеряли лор</h1><p>Такой страницы нет.</p><a class="button" href="${href('/catalog')}">Вернуться к понятиям</a></section>`,{noindex:true}));
 }catch(e){console.error(JSON.stringify({event:'request_error',type:e.name}));res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'});res.end('Не удалось открыть страницу. Попробуйте еще раз.');}});
 server.on('close',()=>clearInterval(timer));return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const port=Number(process.env.PORT||4317),host=process.env.HOST||'127.0.0.1';createApp().listen(port,host,()=>console.log(`НЭН: http://${host}:${port}${base}/`));}
