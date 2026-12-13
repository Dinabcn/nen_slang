import {backup} from 'node:sqlite';
import {mkdirSync,readdirSync,unlinkSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {sync} from './sync.mjs';
import {robotsAllows} from './importer.mjs';

export const officialLists=[
 ['ADS','https://americandialect.org/'],['Oxford','https://corp.oup.com/word-of-the-year/'],
 ['Грамота','https://gramota.ru/'],['Macquarie','https://www.macquariedictionary.com.au/'],
 ['Dictionary.com','https://www.dictionary.com/articles/word-of-the-year'],
 ['Cambridge','https://dictionary.cambridge.org/editorial/word-of-the-year'],
 ['Collins','https://www.collinsdictionary.com/woty'],['Merriam-Webster','https://www.merriam-webster.com/wordplay/word-of-the-year'],
 ['Институт Пушкина','https://www.pushkin.institute/']
];
export function automationSchema(db){db.exec(`CREATE TABLE IF NOT EXISTS scheduled_jobs(name TEXT PRIMARY KEY,last_success INTEGER,last_attempt INTEGER,owner TEXT,lease_until INTEGER,error TEXT);
 CREATE TABLE IF NOT EXISTS official_watch(url TEXT PRIMARY KEY,title TEXT,content_hash TEXT,checked_at TEXT,status TEXT,links TEXT);
 CREATE TABLE IF NOT EXISTS official_review(id TEXT PRIMARY KEY,url TEXT,title TEXT,discovered_at TEXT,status TEXT DEFAULT 'pending');`);}
async function get(url){const r=await fetch(url,{headers:{'User-Agent':'NEN-Encyclopedia/0.3'},redirect:'error',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);const chunks=[];let size=0;for await(const chunk of r.body){size+=chunk.length;if(size>2000000)throw Error('Response too large');chunks.push(chunk);}return Buffer.concat(chunks).toString();}
export async function watchOfficial(db,{fetcher=get,lists=officialLists}={}){
 automationSchema(db);let checked=0,changed=0;const failures=[];
 for(const [title,url] of lists){try{const u=new URL(url),robots=await fetcher(u.origin+'/robots.txt');if(!robotsAllows(robots,u.pathname))throw Error('Robots disallows path');const html=await fetcher(url);
 // Discover only relevant links on the official domain, never mass-import media or publish definitions.
 const links=[...new Set([...html.matchAll(/href=["']([^"']+)["']/gi)].map(m=>{try{return new URL(m[1],url).href;}catch{return '';}}).filter(s=>{try{const v=new URL(s);return v.origin===u.origin&&!v.search&&!v.hash&&/word.of.the.year|woty|slov[oa].goda|slov[oa]-god|202[3-6].*(word|slov)|итоги|слово-года/i.test(decodeURI(v.pathname));}catch{return false;}}))].sort().slice(0,100);
 const hash=createHash('sha256').update(JSON.stringify(links)).digest('hex'),old=db.prepare('SELECT content_hash FROM official_watch WHERE url=?').get(url);
 if(!old||old.content_hash!==hash){changed++;for(const link of links)db.prepare('INSERT OR IGNORE INTO official_review(id,url,title,discovered_at) VALUES(?,?,?,?)').run(createHash('sha256').update(link).digest('hex'),link,title,new Date().toISOString());}
 db.prepare('INSERT OR REPLACE INTO official_watch VALUES(?,?,?,?,?,?)').run(url,title,hash,new Date().toISOString(),'ok',JSON.stringify(links));checked++;
 }catch(e){failures.push({title,url,error:e.message});db.prepare(`INSERT INTO official_watch(url,title,checked_at,status) VALUES(?,?,?,?) ON CONFLICT(url) DO UPDATE SET checked_at=excluded.checked_at,status=excluded.status`).run(url,title,new Date().toISOString(),e.message);}}
 const result={checked,changed,failures};db.prepare('INSERT INTO import_runs(started_at,status,summary) VALUES(?,?,?)').run(new Date().toISOString(),failures.length?'official-partial':'official-ok',JSON.stringify(result));return result;
}
export async function backupDatabase(db,dbPath){const dir=resolve(process.env.BACKUP_DIR||resolve(dirname(dbPath),'backups'));mkdirSync(dir,{recursive:true});const name=new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite';await backup(db,resolve(dir,name));const files=readdirSync(dir).filter(x=>/^\d{4}-.*\.sqlite$/.test(x)).sort().reverse();for(const file of files.slice(7))unlinkSync(resolve(dir,file));return name;}
export async function runScheduled(db,{now=Date.now(),dbPath,runImport=()=>sync(db),runOfficial=()=>watchOfficial(db),runBackup=()=>backupDatabase(db,dbPath)}={}){
 automationSchema(db);const setting=(key,fallback)=>db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value??fallback;
 const month=new Date(now).getUTCMonth()+1;const jobs=[['nen',86400000,setting('nen_import',process.env.NEN_IMPORT_ENABLED)==='true',runImport],['official',(month>=11||month===1?1:7)*86400000,process.env.OFFICIAL_WATCH_ENABLED==='true',runOfficial],['backup',86400000,!!dbPath,runBackup]];const results=[];
 for(const [name,interval,enabled,run] of jobs){if(!enabled)continue;const row=db.prepare('SELECT * FROM scheduled_jobs WHERE name=?').get(name);if(row&&(row.lease_until>now||row.last_success>now-interval||row.last_attempt>now-3600000))continue;const owner=randomUUID();const lock=db.prepare(`INSERT INTO scheduled_jobs(name,last_attempt,owner,lease_until) VALUES(?,?,?,?) ON CONFLICT(name) DO UPDATE SET last_attempt=excluded.last_attempt,owner=excluded.owner,lease_until=excluded.lease_until WHERE scheduled_jobs.lease_until<=? OR scheduled_jobs.lease_until IS NULL`).run(name,now,owner,now+3600000,now);if(!lock.changes)continue;
 try{const result=await run();db.prepare('UPDATE scheduled_jobs SET last_success=?,lease_until=0,error=NULL WHERE name=? AND owner=?').run(now,name,owner);results.push({name,result});}catch(e){db.prepare('UPDATE scheduled_jobs SET lease_until=0,error=? WHERE name=? AND owner=?').run(e.message,name,owner);results.push({name,error:e.message});}}
 return results;
}
export function startScheduler(db,dbPath){let active=false;const tick=async()=>{if(active)return;active=true;try{const results=await runScheduled(db,{dbPath});for(const r of results)console.log(JSON.stringify({event:'scheduled',...r}));}catch(e){console.error(JSON.stringify({event:'scheduler-error',type:e.name}));}finally{active=false;}};const initial=setTimeout(tick,5000),timer=setInterval(tick,60000);initial.unref();timer.unref();return()=>{clearTimeout(initial);clearInterval(timer);};}
