import {phraseMatches} from './modules/phrasebook.mjs';
import {esc,href} from './modules/views.mjs';
export function setupPhrasebook(data){
 const form=document.querySelector('#phrasebook');if(!form)return;const input=form.elements.q,out=document.querySelector('#translation');let timer;
 function show(){const result=phraseMatches(data,input.value);const groups=[['direct','Подходящие выражения'],['close','Близкие по смыслу']];
 out.innerHTML=`<p role="status">${esc(result.message)}</p>`+groups.map(([kind,title])=>{const items=result.items.filter(x=>x.kind===kind);return items.length?`<section class="phrase-group"><h2>${title}</h2><div class="phrase-results">${items.map(({card:c,note})=>`<article class="panel phrase-result" data-result-slug="${esc(c.slug)}"><h3><a href="${href('/term/'+c.slug)}">${esc(c.title)}</a></h3><p>${esc(c.definition)}</p>${note?`<p class="muted">${esc(note)}</p>`:''}${c.warning?`<p class="muted">${esc(c.warning)}</p>`:''}<a class="text-link" href="${href('/term/'+c.slug)}">Открыть карточку</a></article>`).join('')}</div></section>`:'';}).join('')+(result.links?.length?`<nav aria-label="Посмотреть по теме">${result.links.map(l=>`<a class="collection-link" href="${href(l.url)}">${esc(l.title)}</a>`).join('')}</nav>`:'');}
 form.addEventListener('submit',e=>{e.preventDefault();clearTimeout(timer);show();});
 input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(show,140);});
 document.querySelectorAll('[data-phrase]').forEach(b=>b.addEventListener('click',()=>{clearTimeout(timer);input.value=b.dataset.phrase;show();}));show();
}
