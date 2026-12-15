import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {search} from '../src/catalog-data.mjs';
import {phraseMatches} from '../src/phrasebook.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const d=JSON.parse(read('data/catalog.json')),pub=JSON.parse(read('dist/assets/catalog.json'));
test('editorial v12 applied without loss of existing fields; all IDs and relations remain valid',()=>{
 const input=JSON.parse(read('NEN_catalog_editorial_v12.json'));for(const c of d.concepts){const n=input.concepts.find(n=>n.id===c.id&&n.slug===c.slug);assert.ok(n);for(const field of ['definition','teaser','examples'])assert.deepEqual(c[field],n[field]);}for(const p of input.generationPairs.map(p=>({...p,...JSON.parse(read('data/patch-v14.json')).generationPairsUpsert.find(x=>x.now===p.now)}))){const actual=d.generationPairs.find(a=>a.now===p.now);for(const [k,v]of Object.entries(p))assert.deepEqual(actual[k],v);}
 assert.equal(d.concepts.length,235);assert.equal(d.phraseHints.length,135);assert.equal(d.generationPairs.length,68);assert.equal(d.taxonomy.collections.length,17);
 const ids=new Set(d.concepts.map(c=>c.id)),slugs=new Set(d.concepts.map(c=>c.slug));assert.equal(ids.size,235);assert.equal(slugs.size,235);
 for(const c of d.concepts){for(const id of c.related||[])assert.ok(slugs.has(id),c.slug+' related '+id);for(const id of c.topics)assert.ok(d.taxonomy.collections.some(t=>t.id===id));for(const id of c.sources)assert.ok(d.sources.some(s=>s.id===id));}
 for(const h of d.phraseHints)for(const id of h.slugs)assert.ok(slugs.has(id),id);
 for(const p of d.generationPairs){assert.ok(slugs.has(p.now));if(p.past)assert.ok(slugs.has(p.past));}
});
test('public export contains only explicitly permitted NEN sources',()=>{
 assert.equal(pub.concepts.length,235);
 for(const c of pub.concepts){assert.ok(!('evidence'in c));assert.ok(!('epochEvidence'in c));assert.ok(!('relevanceEvidence'in c));const original=d.concepts.find(x=>x.id===c.id);assert.equal(c.definition,original.definition);for(const id of c.sources)assert.ok(original.publicSourceIds.includes(id));const html=read('dist/term/'+c.slug+'.html');assert.ok(!html.includes('Примеры составлены'));if(!c.examples?.length)assert.ok(!html.includes('Как это звучит'));assert.ok(!html.includes('Важен контекст'));
 for(const href of [...html.matchAll(/href="(https?:[^\"]+)"/g)].map(m=>m[1]))assert.ok(['n-e-n.ru','www.n-e-n.ru','nen-slang.vercel.app','t.me','vk.com','wa.me'].includes(new URL(href).hostname),href);
 }
 for(const s of pub.sources)assert.ok(['n-e-n.ru','www.n-e-n.ru'].includes(new URL(s.url).hostname));
});
test('new collections, home order, pairs and hidden phrasebook',()=>{
 const home=read('dist/index.html');const order=['nisheviy','cringe','aura','brainrot','crush','sigma','skuf','lor','looksmaxxing','gosting','pickme','six-seven','emoji-skull','emoji-cry'];const section=read('dist/collections/start-here.html');let prev=-1;for(const slug of order){const pos=section.indexOf('/term/'+slug+'"');assert.ok(pos>prev,slug);prev=pos;}
 for(const t of d.taxonomy.collections)assert.ok(read('dist/collections/'+t.id+'.html').includes(t.title));
 const pairs=read('dist/category/past.html');assert.equal((pairs.match(/class="pair-card"/g)||[]).length,68);assert.ok(pairs.includes('на душе пусто'));
 assert.ok(!home.includes('nav-brand'));const positions=['aria-label="Разделы энциклопедии"','<h2>С чего начать?</h2>','<h2>В наше время…</h2>','Слово дня','<h2>Слова года: самое актуальное</h2>'].map(s=>home.indexOf(s));assert.ok(positions.every((p,i)=>p>=0&&(!i||p>positions[i-1])));for(const id of ['slang','memes','trends','gestures','aesthetics','people'])assert.ok(home.includes('/category/'+id));assert.ok(!home.includes('href="/translate"'));assert.ok(!read('dist/translate.html').includes('id="phrasebook"'));
 assert.equal(search(pub,{q:'  НИШЕВЫЙ  '})[0].slug,'nisheviy');assert.equal(search(pub,{q:'brainrot'})[0].slug,'brainrot');assert.equal(search(pub,{q:'krash'})[0].slug,'crush');assert.ok(search(pub,{q:'капуст'}).some(c=>c.slug==='kapusta'));
});
test('fallback topics are links, not translations; negation preserved',()=>{
 for(const [q,id]of [['Мне хочется побыть одной','offline'],['Поссорилась с подругой','relationships']]){const r=phraseMatches(pub,q);assert.equal(r.items.length,0);assert.ok(r.links.some(l=>l.url==='/collections/'+id));}
 for(const q of ['Мне не нравится этот парень','Я не влюблена','Мне нужен перерыв от людей','мне всё равно'])assert.equal(phraseMatches(pub,q).items.length,0);
});

test('v8 images, exact credits, sharing, nosnippet and sitemap',()=>{
 const mapping=JSON.parse(read('data/image-map.json')),manifest=JSON.parse(read('docs/illustration-manifest-v8.json'));assert.equal(manifest.downloaded,10);
 for(const c of pub.concepts){const html=read('dist/term/'+c.slug+'.html');assert.ok(html.includes('class="definition"><span data-nosnippet'));assert.ok(html.includes('https://t.me/share/url?url='));assert.ok(html.includes('https://vk.com/share.php?url='));assert.ok(html.includes('https://wa.me/?text='));assert.ok(html.includes('noindex,follow'));assert.ok(!html.includes('content="'+c.definition.replaceAll('&','&amp;').replaceAll('"','&quot;')+'"'));if(d.generationPairs.some(p=>p.now===c.slug))assert.ok(html.includes('А мы говорили…'));if(mapping.editorial[c.slug])assert.ok(html.includes(mapping.editorial[c.slug].credit));for(const m of html.matchAll(/<img[^>]+src="([^"?]+)/g))assert.ok(fs.existsSync(new URL('../dist/'+m[1],import.meta.url)));}
 assert.ok(read('dist/sitemap.xml').includes('https://nen-slang.vercel.app/term/lor'));assert.ok(!read('dist/index.html').includes('Тематическая подборка'));
});
