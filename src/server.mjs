import {startScheduler} from './automation.mjs';
import {currentPool} from './relevance.mjs';
import {phraseOptions,phraseResult,publicCard} from './phrasebook.mjs';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {randomInt,randomBytes,createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {openDB,root,allConcepts} from './db.mjs';
import {home,catalog,detail,collectionsPage,about,layout,base,href,esc} from './views.mjs';
import {translatePage,gamePage,privacyPage} from './feature-views.mjs';
import {vote,voteResults,translate,startGame,getGame,answerGame,metric} from './features.mjs';
import {adminRoute} from './admin.mjs';
import {collections,categories} from './taxonomy.mjs';

export function createApp(db=openDB()){
 const limits=new Map(),writes=new Map();const timer=setInterval(()=>{limits.clear();writes.clear();},60000);timer.unref();
 const server=createServer(async(req,res)=>{try{
 const client=process.env.TRUST_PROXY==='true'?String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',').at(-1).trim():req.socket.remoteAddress;const n=(limits.get(client)||0)+1;limits.set(client,n);const posts=req.method==='POST'?(writes.get(client)||0)+1:0;if(posts)writes.set(client,posts);
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 if(n>600||posts>60){res.writeHead(429,{'Retry-After':'60'});return res.end('Слишком много запросов. Попробуйте через минуту.');}
 if(!['GET','HEAD','POST'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD, POST'});return res.end('Method not allowed');}
 const url=new URL(req.url,'http://localhost');let path=url.pathname;
 if(base&&!path.startsWith(base+'/')&&path!==base){res.writeHead(404);return res.end('Not found');}path=path.slice(base.length)||'/';
 const send=(status,body,type='text/html; charset=utf-8')=>{res.writeHead(status,{'Content-Type':type});res.end(req.method==='HEAD'?'':body);};
 if(process.env.INDEXING_ENABLED!=='true')res.setHeader('X-Robots-Tag','noindex, nofollow');
 if(url.searchParams.has('generation')){url.searchParams.delete('generation');res.writeHead(301,{Location:url.pathname+(url.search?'?'+url.searchParams.toString():'')});return res.end();}
 if(path.startsWith('/api/')||path.startsWith('/admin')){
 res.setHeader('Cache-Control','no-store');
 let sid=(req.headers.cookie||'').match(/(?:^|;\s*)nen_session=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(!sid){sid=randomBytes(32).toString('hex');res.setHeader('Set-Cookie',`nen_session=${sid}; HttpOnly; SameSite=Strict; Path=${base||'/'}; Max-Age=31536000${process.env.COOKIE_SECURE==='true'?'; Secure':''}`);}
 const owner=createHash('sha256').update(sid).digest('hex');const csrf=createHash('sha256').update('csrf:'+sid).digest('hex');
 const json=(status,obj)=>send(status,JSON.stringify(obj),'application/json; charset=utf-8');
 if(req.method==='GET'&&path==='/api/session')return json(200,{csrf});
 let body={};if(req.method==='POST'){
 if(req.headers['x-csrf-token']!==csrf)return json(403,{error:'Обновите страницу и повторите действие.'});
 const expected=new URL(process.env.PUBLIC_ORIGIN||`http://${req.headers.host}`).origin;
 if(req.headers.origin&&req.headers.origin!==expected)return json(403,{error:'Недопустимый источник запроса.'});
 if(!String(req.headers['content-type']).startsWith('application/json'))return json(415,{error:'Ожидается JSON.'});
 const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>32768)return json(413,{error:'Слишком большой запрос.'});chunks.push(chunk);}try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{return json(400,{error:'Не удалось прочитать запрос.'});}
 }
 if(path.startsWith('/admin')||path.startsWith('/api/admin'))return adminRoute({db,req,res,path,body,json,send,owner});
 try{
 if(path==='/api/phrase-options'&&req.method==='GET')return json(200,{options:phraseOptions(db,Object.fromEntries(url.searchParams))});
 if(path==='/api/phrase'&&req.method==='POST'){metric(db,'translate',body.direction);return json(200,phraseResult(db,body));}
 if(path==='/api/translate'&&req.method==='POST'){const result=translate(db,body.text,body.direction);metric(db,'translate',body.direction);return json(200,result);}
 if(path==='/api/vote'&&req.method==='POST')return json(200,vote(db,body.concept,owner,body.choice,body.age,body.adult===true));
 if(path==='/api/votes/delete'&&req.method==='POST'){db.prepare('DELETE FROM votes WHERE voter=?').run(owner);return json(200,{ok:true});}
 if(path==='/api/vote'&&req.method==='GET')return json(200,voteResults(db,url.searchParams.get('concept'),owner));
 if(path==='/api/game/start'&&req.method==='POST')return json(200,startGame(db,owner,body));
 if(path==='/api/game/answer'&&req.method==='POST')return json(200,answerGame(db,body.id,owner,body));
 if(path==='/api/game'&&req.method==='GET')return json(200,getGame(db,url.searchParams.get('id'),owner));
 if(path==='/api/suggest'&&req.method==='POST'){const message=String(body.message||'').trim();if(message.length<5||message.length>1500)throw Error('Напишите замечание длиной от 5 до 1500 символов.');db.prepare('INSERT INTO suggestions(concept_id,message) VALUES(?,?)').run(String(body.concept||'').slice(0,100),message);return json(200,{ok:true});}
 }catch(e){return json(400,{error:e.message});}return json(404,{error:'Адрес не найден.'});}
 if(req.method==='POST'){res.setHeader('Allow','GET, HEAD');return send(405,'Method not allowed','text/plain');}
 if(path.startsWith('/assets/')){let p;try{p=decodeURIComponent(path.slice(8));}catch{return send(400,'Bad path','text/plain');}const publicDir=resolve(root,'public');const file=resolve(publicDir,p);if(!file.startsWith(publicDir+sep)||!existsSync(file)||!statSync(file).isFile())return send(404,'Not found','text/plain');const types={'.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2'};if(!types[extname(file)])return send(404,'Not found','text/plain');res.setHeader('Cache-Control','no-cache');return send(200,readFileSync(file),types[extname(file)]);}
 if(path==='/health')return send(200,JSON.stringify({status:'ok',concepts:allConcepts(db).length}),'application/json');
 if(path==='/robots.txt')return send(200,process.env.INDEXING_ENABLED!=='true'?'User-agent: *\nDisallow: /\n':`User-agent: *\nDisallow: ${base}/api/\nDisallow: ${base}/admin\nDisallow: /*?\nSitemap: ${(process.env.PUBLIC_ORIGIN||'http://127.0.0.1:4317')}${href('/sitemap.xml')}\n`,'text/plain');
 if(path==='/sitemap.xml'){const origin=(process.env.PUBLIC_ORIGIN||'http://127.0.0.1:4317').replace(/\/$/,'');const paths=['/','/catalog','/collections','/about','/translate','/quiz','/battle',...categories.filter(t=>allConcepts(db).some(c=>c.categories.includes(t.id))).map(t=>'/category/'+t.id),...allConcepts(db).map(c=>'/term/'+c.slug),...collections.filter(t=>allConcepts(db).some(c=>c.topics.includes(t.id))).map(c=>'/collections/'+c.id)];return send(200,`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p=>`<url><loc>${esc(origin+href(p))}</loc></url>`).join('')}</urlset>`,'application/xml');}
 if(path==='/random'){const cs=currentPool(allConcepts(db));res.writeHead(302,{Location:href('/term/'+cs[randomInt(cs.length)].slug),'Cache-Control':'no-store'});return res.end();}
 if(path==='/'){if(req.method==='GET')metric(db,'page','home');return send(200,home(db));}
 if(path==='/catalog')return send(200,catalog(db,url));
 if(path.startsWith('/category/')){const id=path.slice(10);if(categories.some(c=>c.id===id))return send(200,catalog(db,url,'',id));}
 if(path==='/collections')return send(200,collectionsPage(db));
 if(/^\/collections\/[^/]+$/.test(path)){const id=path.split('/')[2];if(collections.some(c=>c.id===id))return send(200,catalog(db,url,id));}
 if(path.startsWith('/term/')){const moved=db.prepare('SELECT target FROM redirects WHERE slug=?').get(path.slice(6));if(moved){res.writeHead(301,{Location:href('/term/'+moved.target)});return res.end();}const c=allConcepts(db).find(c=>c.slug===path.slice(6));if(c){if(req.method==='GET')metric(db,'card',c.id);return send(200,detail(db,c));}}
 if(path==='/about')return send(200,about());
 if(path==='/translate')return send(200,translatePage(db));
 if(path==='/quiz')return send(200,gamePage(db));
 if(path==='/battle')return send(200,gamePage(db,true));
 if(path==='/privacy')return send(200,privacyPage());
 return send(404,layout('Страница не найдена',`<section class="wrap section"><h1>Кажется, мы потеряли лор</h1><p>Такой страницы нет.</p><a class="button" href="${href('/catalog')}">Вернуться к понятиям</a></section>`,{noindex:true}));
 }catch(e){console.error(JSON.stringify({event:'request_error',type:e.name}));res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'});res.end('Не удалось открыть страницу. Попробуйте еще раз.');}});
 server.on('close',()=>clearInterval(timer));return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const port=Number(process.env.PORT||4317),host=process.env.HOST||'127.0.0.1';const db=openDB(),app=createApp(db);if(process.env.SCHEDULER_ENABLED==='true'){const stop=startScheduler(db,resolve(root,process.env.DB_PATH||'var/encyclopedia.sqlite'));app.on('close',stop);}app.listen(port,host,()=>console.log(`НЭН: http://${host}:${port}${base}/`));let stopping=false;const shutdown=()=>{if(stopping)return;stopping=true;app.close(()=>{db.close();process.exit(0);});setTimeout(()=>process.exit(1),10000).unref();};process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);}
