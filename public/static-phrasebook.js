import {phraseOptions,phraseResult} from './modules/phrasebook.mjs';
export function setupPhrasebook(catalog){
const form=document.querySelector('#phrasebook');
if(form){
 const base='';
 const list=document.querySelector('#phrase-options'),status=document.querySelector('#phrase-status'),out=document.querySelector('#translation');
 let version=0,timer;
 async function options(){const current=++version;status.textContent='Ищем варианты…';try{const q=new URLSearchParams(new FormData(form));const data={options:phraseOptions(catalog,Object.fromEntries(q))};if(current!==version)return;list.replaceChildren();status.textContent=data.options.length?'Выберите вариант:':'Не нашли совпадений. Измените запрос или очистите поиск, чтобы увидеть доступные варианты.';for(const item of data.options){const b=document.createElement('button');b.type='button';b.className='button outline';b.textContent=item.label;b.onclick=()=>show(item.id);list.append(b);}}catch(err){if(current===version)status.textContent=err.message;}}
 async function show(id){const current=++version;out.textContent='Открываем объяснение…';try{const d=phraseResult(catalog,{id,direction:form.elements.direction.value});if(current!==version)return;const panel=document.createElement('section');panel.className='panel';const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;panel.append(el);return el;};add('h2',d.heading);add('p',d.explanation);for(const example of d.card.examples)add('p',example).className='example';if(d.card.warning)add('p',d.card.warning);const link=add('a','Открыть карточку «'+d.card.title+'»');link.href=base+'/term/'+d.card.slug;const copy=add('button','Скопировать объяснение');copy.className='button outline';const feedback=add('p','');feedback.setAttribute('role','status');copy.onclick=async()=>{try{await navigator.clipboard.writeText(d.heading+' — '+d.explanation);feedback.textContent='Скопировано';}catch{feedback.textContent='Выделите текст и скопируйте вручную.';}};out.replaceChildren(panel);}catch(err){if(current===version)out.textContent=err.message;}}
 form.onsubmit=ev=>{ev.preventDefault();clearTimeout(timer);options();};
 form.elements.q.oninput=()=>{clearTimeout(timer);version++;out.replaceChildren();timer=setTimeout(options,180);};
 form.elements.topic.onchange=()=>{out.replaceChildren();options();};
 form.elements.direction.onchange=()=>{clearTimeout(timer);const slang=form.elements.direction.value==='slang';document.querySelector('#phrase-label').textContent=slang?'Что хочется сказать?':'Какое слово нужно объяснить?';document.querySelector('#phrase-topic-label').hidden=!slang;form.elements.q.value='';form.elements.q.placeholder=slang?'Например: расскажи':'Например: лор';form.elements.topic.value='';out.replaceChildren();options();};
 options();
}

}
