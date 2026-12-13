import {home,catalog} from './modules/views.mjs';
import {allConcepts} from './modules/catalog-data.mjs';
import {currentPool} from './modules/relevance.mjs';
let pending;
export function loadCatalog(){return pending ||= fetch('/assets/catalog.json').then(r=>{if(!r.ok)throw Error('Не удалось загрузить каталог. Обновите страницу.');return r.json();});}
const path=location.pathname.replace(/\/$/,'')||'/';
const error=err=>{const el=document.createElement('p');el.className='wrap';el.setAttribute('role','alert');el.textContent=err.message;document.querySelector('main').prepend(el);};
function render(data){
 let html;
 if(path==='/')html=home(data);
 else if(path==='/catalog')html=catalog(data,new URL(location.href));
 else if(path.startsWith('/category/'))html=catalog(data,new URL(location.href),'',path.split('/')[2]);
 else if(path.startsWith('/collections/'))html=catalog(data,new URL(location.href),path.split('/')[2]);
 if(html){const doc=new DOMParser().parseFromString(html,'text/html');document.querySelector('main').replaceChildren(...doc.querySelector('main').childNodes);document.title=doc.title;}
}
async function randomWord(){const data=await loadCatalog(),pool=currentPool(allConcepts(data));location.assign('/term/'+pool[Math.floor(Math.random()*pool.length)].slug);}
document.addEventListener('click',async ev=>{
 const link=ev.target.closest('a[href="/random"]');
 if(link&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&ev.button===0){ev.preventDefault();try{await randomWord();}catch(err){error(err);}return;}
 const button=ev.target.closest('[data-copy]');if(!button)return;
 const status=document.getElementById('copy-status');try{await navigator.clipboard.writeText(new URL(button.dataset.copy,location.origin).href);status.textContent='Ссылка скопирована';}catch{status.textContent='Скопируйте адрес страницы из строки браузера.';}
});
if(path==='/random')randomWord().catch(error);
else if(path==='/'||path==='/catalog'||path.startsWith('/category/')||path.startsWith('/collections/'))loadCatalog().then(render).catch(error);
if(path==='/translate')loadCatalog().then(async data=>{const {setupPhrasebook}=await import('./static-phrasebook.js');setupPhrasebook(data);}).catch(error);
if(path==='/')document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadCatalog().then(render).catch(error);});
