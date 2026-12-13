import {allConcepts,search} from './catalog-data.mjs';
import {normalize} from './search.mjs';
import {isCurrent} from './relevance.mjs';
// Every correspondence points to a sourced card; examples are editorial illustrations.
export const phrases=[
 {id:'story',topic:'Общение',phrase:'Расскажи, как все началось',alternatives:['Расскажи предысторию','Давай всю историю'],slug:'lor',text:'Давай весь лор.',note:'В дружеском разговоре, когда хочется узнать предысторию.'},
 {id:'crush',topic:'Отношения',phrase:'Он мне нравится',alternatives:['Она мне нравится','Мне нравится этот человек'],slug:'crush',text:'Это мой краш.',note:'О человеке, к которому испытывают симпатию.'},
 {id:'awkward',topic:'Эмоции',phrase:'Мне неловко на это смотреть',alternatives:['Мне стыдно за другого','Это неловко'],slug:'cringe',text:'Это кринж.',note:'О неловкой ситуации. Оценка в адрес человека может обидеть.'},
 {id:'atmosphere',topic:'Реакции',phrase:'Какая приятная атмосфера',alternatives:['Здесь хорошая атмосфера'],slug:'vibe',text:'Какой приятный вайб.',note:'О впечатлении от места, музыки или встречи.'},
 {id:'best',topic:'Комплименты',phrase:'Сейчас я в своей лучшей форме',alternatives:['Я на пике формы','У меня лучший период'],slug:'prime',text:'Я в своем прайме.',note:'О периоде, когда чувствуешь себя на высоте; можно с самоиронией.'},
 {id:'promises',topic:'Оценки',phrase:'Он обещает, но ничего не делает',alternatives:['Одни обещания'],slug:'vozdukhan',text:'Ну и воздухан.',note:'Неодобрительная оценка пустых обещаний. Может прозвучать обидно.'},
 {id:'offline',topic:'Общение',phrase:'Хватит сидеть в интернете',alternatives:['Отвлекись от интернета'],slug:'touch-grass',text:'Иди потрогай траву.',note:'Ироничный совет вернуться к жизни за пределами экрана. Может звучать резко.'}
];
export const publicCard=c=>({slug:c.slug,title:c.title,definition:c.definition,examples:c.examples||[],warning:c.warning||''});
export function phraseOptions(db,{direction='adult',q='',topic=''}={}){
 if(!['adult','slang'].includes(direction))throw Error('Выберите направление.');
 const cards=allConcepts(db).filter(isCurrent),n=normalize(String(q).slice(0,160));
 if(direction==='slang')return phrases.filter(p=>cards.some(c=>c.slug===p.slug)&&(!topic||p.topic===topic)&&(!n||normalize([p.phrase,...p.alternatives,p.text,p.topic].join(' ')).includes(n))).map(p=>({id:p.id,label:p.phrase,topic:p.topic}));
 const hits=(n?search(db,{q}).filter(isCurrent):cards.filter(c=>c.categories.includes('slang'))).filter(c=>c.examples?.length);
 return hits.slice(0,20).map(c=>({id:c.slug,label:c.title,topic:''}));
}
export function phraseResult(db,{direction,id}){
 const cards=allConcepts(db).filter(isCurrent);
 if(direction==='slang'){const p=phrases.find(p=>p.id===id),c=p&&cards.find(c=>c.slug===p.slug);if(!c)throw Error('Выберите фразу из списка.');return {heading:p.text,explanation:p.note,card:publicCard(c)};}
 if(direction!=='adult')throw Error('Выберите направление.');
 const c=cards.find(c=>c.slug===id);if(!c)throw Error('Выберите слово из списка.');
 return {heading:c.title,explanation:c.definition,card:publicCard(c)};
}
