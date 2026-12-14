import {home,catalog,catalogResults,esc,href,teaser} from './modules/views.mjs';
import {allConcepts,search} from './modules/catalog-data.mjs';
import {currentPool} from './modules/relevance.mjs';
let pending;
export function loadCatalog(){return pending ||= fetch('/assets/catalog.json').then(r=>{if(!r.ok)throw Error('Не удалось загрузить каталог. Обновите страницу.');return r.json();});}
const path=location.pathname.replace(/\/$/,'')||'/';
const error=err=>{const el=document.createElement('p');el.className='wrap';el.setAttribute('role','alert');el.textContent=err.message;document.querySelector('main').prepend(el);};
function bindSearch(data){
 const form=document.querySelector('.global-search');if(!form)return;const input=form.elements.q,box=document.querySelector('#search-suggestions');let timer;
 function update(){const q=input.value.slice(0,160).trim();
  if(path==='/catalog'){
   const url=new URL(location.href);url.search='';if(q)url.searchParams.set('q',q);history.replaceState(null,'',url.pathname+url.search);
   document.querySelector('#catalog-results').innerHTML=catalogResults(data,url);const nav=document.querySelector('[data-section-nav]');if(nav)nav.hidden=!!q;return;
  }
  if(!q){box.hidden=true;box.replaceChildren();return;}
  const found=search(data,{q});box.hidden=false;
  box.innerHTML=found.length?found.slice(0,6).map(c=>`<a href="${href('/term/'+c.slug)}"><strong>${esc(c.title)}</strong>${teaser(c)?`<small><span data-nosnippet>${esc(teaser(c))}</span></small>`:''}</a>`).join('')+`<a class="text-link" href="${href('/catalog')}?q=${encodeURIComponent(q)}">Все результаты (${found.length})</a>`:'<p>Пока не нашли. Попробуйте другое слово или короткую фразу.</p>';
 }
 input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(update,140);});
 input.addEventListener('keydown',e=>{if(e.key==='Escape'){clearTimeout(timer);box.hidden=true;}});
 if(path==='/catalog')form.addEventListener('submit',e=>{e.preventDefault();clearTimeout(timer);update();});
}
function render(data){
 let html;
 if(path==='/')html=home(data);
 else if(path==='/catalog')html=catalog(data,new URL(location.href));
 else if(path.startsWith('/category/'))html=catalog(data,new URL(location.href),'',path.split('/')[2]);
 else if(path.startsWith('/collections/'))html=catalog(data,new URL(location.href),path.split('/')[2]);
 if(html){const doc=new DOMParser().parseFromString(html,'text/html');document.querySelector('main').replaceChildren(...doc.querySelector('main').childNodes);document.title=doc.title;}
 bindSearch(data);
}
async function randomWord(){const data=await loadCatalog(),pool=currentPool(allConcepts(data));location.assign('/term/'+pool[Math.floor(Math.random()*pool.length)].slug);}
document.addEventListener('click',async ev=>{
 const link=ev.target.closest('a[href="/random"]');
 if(link&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&ev.button===0){ev.preventDefault();try{await randomWord();}catch(err){error(err);}return;}
 const native=ev.target.closest('[data-share]');
 if(native){try{await navigator.share({title:document.querySelector('.detail h1').textContent,url:document.querySelector('link[rel=canonical]').href});}catch(err){if(err.name!=='AbortError')document.getElementById('copy-status').textContent='Используйте копирование ссылки.';}return;}
 const button=ev.target.closest('[data-copy]');if(!button)return;
 const status=document.getElementById('copy-status');try{await navigator.clipboard.writeText(new URL(button.dataset.copy,location.origin).href);status.textContent='Ссылка скопирована';}catch{status.textContent='Скопируйте адрес страницы из строки браузера.';}
});
if(path==='/random')randomWord().catch(error);
else if(path==='/'||path==='/catalog'||path.startsWith('/category/')||path.startsWith('/collections/'))loadCatalog().then(render).catch(error);
if(path==='/translate')loadCatalog().then(async data=>{const {setupPhrasebook}=await import('./static-phrasebook.js');setupPhrasebook(data);}).catch(error);
window.addEventListener('popstate',()=>loadCatalog().then(render).catch(error));
// Refresh the daily word only when the UTC date has actually changed.
let day=new Date().toISOString().slice(0,10);
if(path==='/')document.addEventListener('visibilitychange',()=>{const now=new Date().toISOString().slice(0,10);if(!document.hidden&&now!==day){day=now;loadCatalog().then(render).catch(error);}});

if(navigator.share)document.querySelectorAll('[data-share]').forEach(button=>button.hidden=false);
