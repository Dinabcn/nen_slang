import {phraseMatches} from './modules/phrasebook.mjs';
import {esc,href} from './modules/views.mjs';
export function setupPhrasebook(data){
 const form=document.querySelector('#phrasebook'),input=form.elements.q,out=document.querySelector('#translation');let timer;
 function show(){const result=phraseMatches(data,input.value);out.innerHTML=`<p role="status">${esc(result.message)}</p><div class="phrase-results">${result.items.map(({card:c,note})=>`<article class="panel phrase-result"><h2><a href="${href('/term/'+c.slug)}">${esc(c.title)}</a></h2><p>${esc(c.definition)}</p>${note?`<p class="muted">${esc(note)}</p>`:''}${c.warning?`<p class="muted">${esc(c.warning)}</p>`:''}<a class="text-link" href="${href('/term/'+c.slug)}">Открыть карточку</a></article>`).join('')}</div>`;}
 form.addEventListener('submit',e=>{e.preventDefault();clearTimeout(timer);show();});
 input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(show,140);});
 document.querySelectorAll('[data-phrase]').forEach(b=>b.addEventListener('click',()=>{clearTimeout(timer);input.value=b.dataset.phrase;show();}));show();
}
