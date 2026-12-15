import {publicSource} from './relevance.mjs';
// Only explicit public fields are shipped. Full editorial data stays in data/catalog.json.
export function publicCatalog(data){
 const allowed=new Set(data.concepts.flatMap(c=>c.publicSourceIds||[]));
 const sources=data.sources.filter(s=>allowed.has(s.id)&&publicSource(s)).map(({id,url,title})=>({id,url,title}));
 const sourceIds=new Set(sources.map(s=>s.id));
 const fields=['id','slug','title','aliases','definition','teaser','categories','topics','generations','keywords','related','addedAt','searchPhrases','examples','exampleKind','warning','history'];
 const concepts=data.concepts.map(c=>{const out=Object.fromEntries(fields.filter(k=>c[k]!==undefined).map(k=>[k,c[k]]));out.publicSourceIds=(c.publicSourceIds||[]).filter(id=>sourceIds.has(id));out.sources=out.publicSourceIds;out.currentUsageDates=(c.relevanceEvidence||[]).filter(e=>e.kind==='current-usage'&&e.url&&e.date).map(e=>e.date);return out;});
 return {curatedGenerationPairs:data.curatedGenerationPairs,pastIntro:data.pastIntro,noAnalogueExamples:data.noAnalogueExamples,version:data.version,concepts,sources,taxonomy:data.taxonomy,redirects:data.redirects,generationPairs:data.generationPairs,phraseHints:data.phraseHints,phraseExamples:data.phraseExamples,phraseNoMatch:data.phraseNoMatch};
}
