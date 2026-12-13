import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {search,allConcepts,wordOfDay} from '../src/catalog-data.mjs';
import {currentPool,isCurrent,publicSource} from '../src/relevance.mjs';
import {phraseOptions,phraseResult} from '../src/phrasebook.mjs';
import {catalog} from '../src/views.mjs';
const root=resolve(import.meta.dirname,'..');
const data=JSON.parse(readFileSync(resolve(root,'data/catalog.json'),'utf8'));
test('all 215 cards, source links, categories and collections are published',()=>{
 assert.equal(data.concepts.length,215);assert.equal(allConcepts(data).length,215);
 for(const c of data.concepts){const html=readFileSync(resolve(root,'dist/term/'+c.slug+'.html'),'utf8');assert.ok(html.includes('<h1>'));for(const id of c.sources){const source=data.sources.find(s=>s.id===id);assert.ok(source);if(publicSource(source))assert.ok(html.includes(source.url.replaceAll('&','&amp;')));}}
 for(const c of data.taxonomy.categories)assert.ok(existsSync(resolve(root,'dist/category/'+c.id+'.html')));
 for(const c of data.taxonomy.collections)assert.ok(existsSync(resolve(root,'dist/collections/'+c.id+'.html')));
});
test('search, aliases, category filters and pagination work with JSON',()=>{
 assert.equal(search(data,{q:'лор'})[0].slug,'lor');assert.equal(search(data,{q:'crush'})[0].slug,'crush');
 assert.ok(search(data,{category:'past'}).every(c=>c.categories.includes('past')));
 const html=catalog(data,new URL('https://example.test/catalog?q=лор'));assert.ok(html.includes('/term/lor'));
 assert.ok(catalog(data,new URL('https://example.test/catalog?page=2')).includes('aria-current="page"'));
});
test('daily word and random pool stay current; phrasebook works without API',()=>{
 const pool=currentPool(allConcepts(data));assert.ok(pool.length>1);assert.ok(pool.every(isCurrent));
 const a=wordOfDay(pool,new Date('2026-12-13T00:00:00Z')),b=wordOfDay(pool,new Date('2026-12-13T23:59:59Z')),c=wordOfDay(pool,new Date('2026-12-14T00:00:00Z'));
 assert.equal(a.id,b.id);assert.notEqual(a.id,c.id);
 for(const direction of ['adult','slang']){const options=phraseOptions(data,{direction});assert.ok(options.length);assert.ok(phraseResult(data,{direction,id:options[0].id}).card.definition);}
});
test('published output contains no disabled routes or runtime database code',()=>{
 const files=readdirSync(resolve(root,'dist'),{recursive:true}).filter(p=>/\.(html|mjs|js)$/.test(p));
 for(const file of files){const text=readFileSync(resolve(root,'dist',file),'utf8');assert.doesNotMatch(text,/href="\/(?:quiz|battle|admin)(?:["/])|\/api\/|node:sqlite|data-vote|data-suggestion|interactive\.js/);}
 for(const path of ['admin.html','quiz.html','battle.html','assets/interactive.js'])assert.ok(!existsSync(resolve(root,'dist',path)));
});
