export const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}\p{Extended_Pictographic}\s]/gu,' ').replace(/\s+/g,' ').trim();
const letters={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
export const transliterate=s=>normalize(s).split('').map(c=>letters[c]??c).join('');
export const semanticQuery=q=>q;
export function distance(a,b){if(Math.abs(a.length-b.length)>2)return 3;let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]!==b[j-1]));row=next;}return row[b.length];}
const stop=new Set('я ты мы вы он она оно они мне меня тебе ему ей нам вам мой мои моя его ее их этот эта это эти тот та то такой такая такие как какой какая которое который хочу хочется нужно нужен надо очень сильно гораздо намного постоянно уже еще только вдруг со на по из от за для в и а но или с у к об о чтобы бы были был была быть всем все совсем чем чем-то себе себя один одну'.split(' '));
// Small language normalizer, not a second editorial dictionary. Negation stays attached to its word.
export function stem(word){
 let w=word.replace(/(ся|сь)$/,'');
 if(/^поссор/.test(w))w=w.slice(2);
 if(w.length>5)w=w.replace(/(яться|аться|яться|лась|лись|лась|ешься|ется|ются)$/,'');
 if(w.length>5)w=w.replace(/(иями|ями|ами|ого|ему|ому|ыми|ими|ешь|ете|ют|ет|ит|ут|ать|ять|ить|еть|ала|али|ила|или|ела|ели|ый|ий|ая|яя|ое|ее|ые|ие|ов|ей|ом|ем|ам|ям|ах|ях)$/,'');
 if(w.length>4)w=w.replace(/[аеиоуыюя]$/,'');
 return w;
}
export function tokens(text){let neg=false;const out=[];for(const w of normalize(text).split(' ')){if(w==='не'){neg=true;continue;}if(stop.has(w))continue;if(!w)continue;out.push((neg?'!':'')+stem(w));neg=false;}return [...new Set(out)];}
function similar(a,b){if(a.startsWith('!')!==b.startsWith('!'))return false;if(a===b)return true;const x=transliterate(a.replace(/^!/,'')),y=transliterate(b.replace(/^!/,''));if(x===y)return true;if(Math.min(x.length,y.length)>=5&&Math.abs(x.length-y.length)<=2&&(x.startsWith(y)||y.startsWith(x)))return true;return x.length>=5&&y.length>=5&&distance(x,y)<=1;}
export function phraseScore(phrase,query){
 const p=normalize(phrase),q=normalize(query);if(!p||!q)return 0;
 if(p===q||transliterate(p)===transliterate(q))return 140;
 const a=tokens(q),b=tokens(p);if(!a.length||!b.length)return 0;
 // A negated matching word must never inherit its positive meaning (and vice versa).
 if(a.some(x=>b.some(y=>x.startsWith('!')!==y.startsWith('!')&&similar(x.replace(/^!/,''),y.replace(/^!/,'')))))return 0;
 const hits=a.filter(x=>b.some(y=>similar(x,y))).length;
 if(hits===a.length&&hits===b.length)return 130;
 if(hits>=2&&hits/a.length>=.6&&hits/b.length>=.5)return 80+Math.round(20*hits/a.length);
 if(hits>=2&&hits/b.length>=.8&&hits/a.length>=.35)return 75;
 // A one-word association can answer a short query, not an arbitrary long sentence.
 if(a.length===1&&b.length===1&&hits)return 115;
 return 0;
}
export function hintScore(queries,query){return Math.max(0,...queries.map(p=>phraseScore(p,query)));}
export function nameScore(c,query){const q=normalize(query);if(!q)return 0;const tq=transliterate(q),names=[c.title,...(c.aliases||[])].map(normalize);
 if(names.includes(q))return 200;
 if(names.some(n=>transliterate(n)===tq))return 190;
 if(q.length>=2&&names.some(n=>n.includes(q)||transliterate(n).includes(tq)))return 160;
 if(q.length>=4&&q.length<=32&&names.some(n=>distance(n,q)<=1||distance(transliterate(n),tq)<=1))return 150;
 return 0;
}
export function score(c,query){const q=normalize(query);if(!q)return 1;const name=nameScore(c,q);if(name)return name;
 const semantic=hintScore(c.searchPhrases||[],q);if(semantic)return semantic;
 if(q.length<3)return 0;
 const text=normalize([c.definition,...(c.keywords||[])].join(' ')),latin=transliterate(text),lq=transliterate(q);
 if(text.startsWith(q)||text.includes(' '+q)||latin.startsWith(lq)||latin.includes(' '+lq))return 60;
 const wanted=tokens(q),words=tokens(text);return wanted.length&&wanted.every(t=>words.some(w=>similar(t,w)))?50:0;
}
