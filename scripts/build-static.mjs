import {readFileSync,writeFileSync,mkdirSync,cpSync,rmSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),out=resolve(root,'dist');
// dist is exclusively generated output inside this project.
if(dirname(out)!==root)throw Error('Invalid output directory');
const editorial=JSON.parse(readFileSync(resolve(root,'data/catalog.json'),'utf8'));
const {publicCatalog}=await import('../src/public-catalog.mjs');
const data=publicCatalog(editorial);
const ids=new Set(),slugs=new Set(),sourceIds=new Set(data.sources.map(s=>s.id));
for(const c of data.concepts){
 if(!c.id||ids.has(c.id)||slugs.has(c.slug)||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.slug)||!c.definition)throw Error('Invalid card '+c.id);
 if(c.sources.some(id=>!sourceIds.has(id)))throw Error('Missing source: '+c.id);
 ids.add(c.id);slugs.add(c.slug);
}
process.env.PUBLIC_ORIGIN ||= process.env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL:'https://nen-slang.vercel.app';
process.env.BASE_PATH='';
if(process.env.INDEXING_ENABLED==='true'&&(!process.env.PUBLIC_ORIGIN||new URL(process.env.PUBLIC_ORIGIN).hostname.endsWith('.vercel.app')))throw Error('Indexing requires the approved production PUBLIC_ORIGIN, not the demo.');
const {home,catalog,detail,collectionsPage,about,layout}=await import('../src/views.mjs');
const {translatePage,privacyPage}=await import('../src/static-pages.mjs');
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
const write=(name,body)=>{const file=resolve(out,name);if(!file.startsWith(out+'/')&&!file.startsWith(out+'\\'))throw Error('Invalid output path');mkdirSync(dirname(file),{recursive:true});writeFileSync(file,body);};
const page=(path,body)=>write(path==='/'?'index.html':path.slice(1)+'.html',body);
page('/',home(data));page('/catalog',catalog(data,new URL('https://catalog.local/catalog')));
page('/collections',collectionsPage(data));page('/about',about());page('/translate',translatePage(data));page('/privacy',privacyPage());
page('/random',layout('Случайное слово','<section class="wrap section"><h1>Выбираем слово…</h1><p role="status" id="random-status">Сейчас откроется случайная карточка.</p><noscript>Включите JavaScript или <a href="/catalog">откройте каталог</a>.</noscript></section>',{path:'/random'}));
for(const t of data.taxonomy.categories)page('/category/'+t.id,catalog(data,new URL('https://catalog.local/category/'+t.id),'',t.id));
for(const t of data.taxonomy.collections)page('/collections/'+t.id,catalog(data,new URL('https://catalog.local/collections/'+t.id),t.id));
for(const c of data.concepts.filter(c=>!c.hidden))page('/term/'+c.slug,detail(data,c));
for(const r of data.redirects||[]){if(!slugs.has(r.target)||! /^[a-z0-9-]+$/.test(r.slug))throw Error('Invalid redirect');page('/term/'+r.slug,layout('Карточка переехала',`<section class="wrap section"><h1>Карточка переехала</h1><a href="/term/${r.target}">Открыть карточку</a></section>`,{path:'/term/'+r.target}));}
write('404.html',layout('Страница не найдена','<section class="wrap section"><h1>Кажется, мы потеряли лор</h1><p>Такой страницы нет.</p><a class="button" href="/catalog">Вернуться к понятиям</a></section>',{noindex:true}));
mkdirSync(resolve(out,'assets'),{recursive:true});
for(const file of ['fonts.css','style.css','logo.svg','static-app.js','static-phrasebook.js'])cpSync(resolve(root,'public',file),resolve(out,'assets',file),{recursive:true,force:true});
cpSync(resolve(root,'public/fonts'),resolve(out,'assets/fonts'),{recursive:true});
for(const file of ['views.mjs','catalog-data.mjs','search.mjs','taxonomy.mjs','relevance.mjs','phrasebook.mjs','illustrations.mjs','share-icons.mjs']){mkdirSync(resolve(out,'assets/modules'),{recursive:true});cpSync(resolve(root,'src',file),resolve(out,'assets/modules',file));}
cpSync(resolve(root,'public/images'),resolve(out,'assets/images'),{recursive:true});
write('assets/catalog.json',JSON.stringify(data));
const indexing=process.env.INDEXING_ENABLED==='true',origin=process.env.PUBLIC_ORIGIN.replace(/\/$/,'');
const urls=['/','/catalog','/collections','/about',...data.taxonomy.categories.map(t=>'/category/'+t.id),...data.taxonomy.collections.map(t=>'/collections/'+t.id),...data.concepts.map(c=>'/term/'+c.slug)];
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(p=>'<url><loc>'+origin+p+'</loc></url>').join('')+'</urlset>');
// Allow crawling to see noindex; blocking all robots would hide the noindex directive.
write('robots.txt','User-agent: *\nAllow: /\n'+(indexing?'Sitemap: '+origin+'/sitemap.xml\n':''));
console.log(`Built ${data.concepts.length} cards, ${data.sources.length} sources. Output: dist (static files only).`);
