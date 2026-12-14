import {search} from './catalog-data.mjs';
import {normalize,nameScore,hintScore} from './search.mjs';
import {isCurrent} from './relevance.mjs';
export function phraseMatches(data,query){
 const q=normalize(String(query).slice(0,160));if(!q)return {items:[],message:'Введите слово или выберите готовую фразу.'};
 const missing=(data.phraseNoMatch||[]).find(x=>x.queries.some(p=>normalize(p)===q));if(missing)return {items:[],message:missing.message};
 const matches=search(data,{q}).filter(isCurrent),exact=matches.find(c=>nameScore(c,q)>=190);
 const hints=(data.phraseHints||[]).filter(h=>hintScore(h.queries,q)>0||(exact&&h.slugs.includes(exact.slug)));
 const relevant=matches.filter(c=>!hints.length||nameScore(c,q)>=160||hints.some(h=>h.slugs.includes(c.slug)));
 const items=relevant.slice(0,6).map(c=>({card:c,note:nameScore(c,q)>=190?'':hints.find(h=>h.slugs.includes(c.slug))?.note||''}));
 if(exact)for(const h of hints)for(const slug of h.slugs){const c=data.concepts.find(c=>c.slug===slug&&isCurrent(c));if(c&&!items.some(x=>x.card.slug===slug)&&items.length<6)items.push({card:c,note:'Близко по смыслу: '+h.note});}
 return {items,message:items.length?(exact?'Значение и близкие выражения':'Подходящие варианты — выбирайте по ситуации'):'Подходящих соответствий пока нет. Попробуйте другое слово или более короткую фразу.'};
}
