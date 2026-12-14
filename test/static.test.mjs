import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {search,allConcepts,wordOfDay} from '../src/catalog-data.mjs';
import {currentPool,isCurrent,publicSource} from '../src/relevance.mjs';
import {phraseMatches} from '../src/phrasebook.mjs';
import {catalog} from '../src/views.mjs';
const root=resolve(import.meta.dirname,'..');
const data=JSON.parse(readFileSync(resolve(root,'data/catalog.json'),'utf8'));
test('all 235 cards, source links, categories and collections are published',()=>{
 assert.equal(data.concepts.length,235);assert.equal(allConcepts(data).length,235);
 for(const c of data.concepts){const html=readFileSync(resolve(root,'dist/term/'+c.slug+'.html'),'utf8');assert.ok(html.includes('<h1>'));for(const id of c.sources){const source=data.sources.find(s=>s.id===id);assert.ok(source);if(c.publicSourceIds.includes(id)&&publicSource(source))assert.ok(html.includes(source.url.replaceAll('&','&amp;')));}}
 for(const c of data.taxonomy.categories)assert.ok(existsSync(resolve(root,'dist/category/'+c.id+'.html')));
 for(const c of data.taxonomy.collections)assert.ok(existsSync(resolve(root,'dist/collections/'+c.id+'.html')));
});
test('search, aliases, category filters and pagination work with JSON',()=>{
 assert.equal(search(data,{q:'лор'})[0].slug,'lor');assert.equal(search(data,{q:'crush'})[0].slug,'crush');
 assert.ok(search(data,{category:'past'}).every(c=>c.categories.includes('past')));
 assert.equal(search(data,{q:'  КРАШ  ',category:'past'})[0].slug,'crush');assert.equal(search(data,{q:'krash'})[0].slug,'crush');assert.ok(search(data,{q:'лор'}).length>=4);assert.ok(search(data,{q:'kapus'}).some(c=>c.slug==='kapusta'));assert.ok(search(data,{q:'деньги'}).some(c=>c.slug==='kapusta'));
 assert.equal(data.generationPairs.length,67);const past=catalog(data,new URL('https://example.test/category/past'),'','past');assert.ok(past.includes('pair-card'));assert.ok(!past.includes('<form'));
 const cringe=catalog(data,new URL('https://example.test/category/cringe'),'','cringe');assert.ok(!cringe.includes('<select'));assert.ok(!cringe.includes('Применить'));
 const html=catalog(data,new URL('https://example.test/catalog?q=лор'));assert.ok(html.includes('/term/lor'));
 assert.ok(catalog(data,new URL('https://example.test/catalog?page=2')).includes('aria-current="page"'));
});
test('daily word and random pool stay current; phrasebook works without API',()=>{
 const pool=currentPool(allConcepts(data));assert.ok(pool.length>1);assert.ok(pool.every(isCurrent));
 const a=wordOfDay(pool,new Date('2026-12-13T00:00:00Z')),b=wordOfDay(pool,new Date('2026-12-13T23:59:59Z')),c=wordOfDay(pool,new Date('2026-12-14T00:00:00Z'));
 assert.equal(a.id,b.id);assert.notEqual(a.id,c.id);
 // Phrasebook is hidden because the independent browser acceptance threshold was not met.
 assert.equal(phraseMatches(data,'мне всё равно').items.length,0);assert.ok(phraseMatches(data,'классно').items.some(x=>x.card.slug==='imba'));assert.ok(phraseMatches(data,'krash').items.some(x=>x.card.slug==='crush'));assert.equal(phraseMatches(data,'квантовый огурец').items.length,0);
});
test('published output contains no disabled routes or runtime database code',()=>{
 const files=readdirSync(resolve(root,'dist'),{recursive:true}).filter(p=>/\.(html|mjs|js)$/.test(p));
 for(const file of files){const text=readFileSync(resolve(root,'dist',file),'utf8');assert.doesNotMatch(text,/href="\/(?:quiz|battle|admin)(?:["/])|\/api\/|node:sqlite|data-vote|data-suggestion|interactive\.js/);}
 for(const path of ['admin.html','quiz.html','battle.html','assets/interactive.js'])assert.ok(!existsSync(resolve(root,'dist',path)));
});
