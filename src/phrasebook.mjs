import {normalize,nameScore,hintScore,tokens} from './search.mjs';
import {isHistorical} from './relevance.mjs';
const noMatch='Не нашли подходящего выражения. Попробуйте посмотреть здесь:';
export function topicLinks(data,query){
 const q=tokens(query);
 return data.taxonomy.collections.map(t=>({t,score:Math.max(hintScore(t.searchPhrases||[],query),...(t.searchPhrases||[]).map(p=>{const words=tokens(p);return words.some(w=>q.some(x=>x===w||(x.length>=4&&w.length>=4&&(x.includes(w)||w.includes(x)))))?30:0;}))})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,2).map(({t})=>({title:t.title,url:'/collections/'+t.id}));
}
export function phraseMatches(data,query){
 const q=normalize(String(query).slice(0,160));if(!q)return {items:[],links:[],message:'Введите слово или короткую фразу.'};
 const fallback=()=>{const links=topicLinks(data,q);return {items:[],message:noMatch,links:links.length?links:[{title:'Полный словарь',url:'/catalog'}]};};
 if((data.phraseNoMatch||[]).some(h=>h.queries.some(p=>normalize(p)===q)))return fallback();
 const candidates=new Map();
 const put=(card,score,note='',kind='close')=>{if(!card||card.hidden||isHistorical(card))return;const old=candidates.get(card.slug);if(!old||score>old.score)candidates.set(card.slug,{card,score,note,kind});};
 // Union first: a hint may reference a card with no textual overlap in its definition.
 for(const c of data.concepts){const n=nameScore(c,q);if(n>=150)put(c,n,'',n>=190?'direct':'close');
 const s=hintScore(c.searchPhrases||[],q);if(s&&!c.categories.includes('gestures'))put(c,Math.min(s,95),'Близкий вариант: проверьте, подходит ли описанная ситуация.');}
 for(const h of data.phraseHints||[]){const s=hintScore(h.queries,q);if(!s)continue;for(const slug of h.slugs){const c=data.concepts.find(c=>c.slug===slug);
 // Literal emoji names are useful in search, but not a translation of a situation.
 if(c?.categories.includes('gestures')&&/^(тающее лицо|увядшая роза|красный флаг|щенячьи глаза)$/.test(q))continue;
 put(c,s,h.note||(s<130?'Близкий вариант: значение зависит от ситуации.':''),s>=130?'direct':'close');}}
 const items=[...candidates.values()].sort((a,b)=>b.score-a.score||a.card.title.localeCompare(b.card.title,'ru')).slice(0,6);
 return items.length?{items,links:[],message:'Выражения для этой ситуации'}:fallback();
}
