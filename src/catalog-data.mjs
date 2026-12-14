import {score,hintScore,normalize} from './search.mjs';
export const allConcepts=data=>data.concepts.filter(c=>!c.hidden);
export function search(data,{q='',category='',collection='',generation=''}={}){
 q=normalize(String(q).slice(0,160));const hints=new Map();
 for(const h of data.phraseHints||[]){const n=hintScore(h.queries,q);if(n)for(const slug of h.slugs)hints.set(slug,Math.max(hints.get(slug)||0,n));}
 return allConcepts(data).filter(c=>q||((!category||c.categories.includes(category))&&(!collection||c.topics.includes(collection))&&(!generation||c.generations.some(g=>g.id===generation))))
 .map(c=>({c,score:Math.max(score(c,q),hints.get(c.slug)||0)})).filter(x=>x.score>0)
 .sort((a,b)=>b.score-a.score||a.c.title.localeCompare(b.c.title,'ru')).map(x=>x.c);
}
export function wordOfDay(cards,date=new Date()){
 const sorted=[...cards].sort((a,b)=>a.id.localeCompare(b.id));
 return sorted[Math.floor(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())/86400000)%sorted.length];
}
