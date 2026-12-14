export const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}\p{Extended_Pictographic}\s]/gu,' ').replace(/\s+/g,' ').trim();
const letters={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
export const transliterate=s=>normalize(s).split('').map(c=>letters[c]??c).join('');
const stop=new Set('я ты мы вы он она оно они мне меня тебе это этот эта то и а но или в на по из от за для как что с со у к не'.split(' '));
const tokens=s=>normalize(s).split(' ').filter(t=>t&&!stop.has(t));
export const semanticQuery=q=>q;
export function distance(a,b){if(Math.abs(a.length-b.length)>2)return 3;let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]!==b[j-1]));row=next;}return row[b.length];}
const stem=s=>s.length>=6?s.replace(/(ыми|ами|ого|ому|ый|ая|ое|ые|ях|ах|ов|ей|ом|ем)$/u,""):s;
function wordsMatch(text,q){const wanted=tokens(q),words=tokens(text);return wanted.length&&wanted.every(t=>words.some(w=>w===t||(t.length>=4&&w.startsWith(stem(t)))));}
export function nameScore(c,query){const q=normalize(query);if(!q)return 0;const tq=transliterate(q),names=[c.title,...c.aliases].map(normalize);
 if(names.includes(q))return 200;
 if(names.some(n=>transliterate(n)===tq))return 190;
 if(names.some(n=>n.includes(q)||transliterate(n).includes(tq)))return 160;
 if(q.length>=4&&q.length<=32&&names.some(n=>distance(n,q)<=(q.length>7?2:1)||distance(transliterate(n),tq)<=1))return 90;
 return 0;
}
export function score(c,query){const q=normalize(query);if(!q)return 1;const name=nameScore(c,q);if(name)return name;
 if(q.length<3)return 0;
 const text=[c.definition,...(c.keywords||[]),...(c.searchPhrases||[])].join(' ');
 const words=normalize(text),latin=transliterate(text),latinQ=transliterate(q);if(words.startsWith(q)||words.includes(" "+q)||latin.startsWith(latinQ)||latin.includes(" "+latinQ))return 70;
 return wordsMatch(text,q)?55:0;
}
export function hintScore(queries,query){const q=normalize(query);if(!q)return 0;
 return Math.max(0,...queries.map(p=>{p=normalize(p);if(p===q||transliterate(p)===transliterate(q))return 140;
 // Do not turn a negated request into its opposite.
 if(p.split(' ').includes('не')!==q.split(' ').includes('не'))return 0;
 if(q.length>=3&&p.includes(q))return 115;
 return wordsMatch(p,q)?110:0;
 }));
}
