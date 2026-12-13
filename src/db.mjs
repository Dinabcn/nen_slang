import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {normalize,score,semanticQuery} from './search.mjs';
import {migrate} from './features.mjs';
export const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const seed=JSON.parse(readFileSync(resolve(root,'data/seed.json'),'utf8'));
export function openDB(path=resolve(root,process.env.DB_PATH||'var/encyclopedia.sqlite')){
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true}); const db=new DatabaseSync(path);
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS concepts(id TEXT PRIMARY KEY,slug TEXT UNIQUE NOT NULL,title TEXT NOT NULL,definition TEXT NOT NULL,payload TEXT NOT NULL,editorial_lock INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS aliases(normalized TEXT PRIMARY KEY,concept_id TEXT NOT NULL REFERENCES concepts(id));
 CREATE TABLE IF NOT EXISTS sources(id TEXT PRIMARY KEY,url TEXT UNIQUE NOT NULL,title TEXT NOT NULL,checked_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS concept_sources(concept_id TEXT REFERENCES concepts(id),source_id TEXT REFERENCES sources(id),PRIMARY KEY(concept_id,source_id));
 CREATE TABLE IF NOT EXISTS revisions(id INTEGER PRIMARY KEY,concept_id TEXT NOT NULL,old_payload TEXT,new_payload TEXT NOT NULL,actor TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS import_runs(id INTEGER PRIMARY KEY,started_at TEXT NOT NULL,status TEXT NOT NULL,summary TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS article_state(url TEXT PRIMARY KEY,content_hash TEXT,etag TEXT,last_modified TEXT,last_checked TEXT,status TEXT);
 CREATE TABLE IF NOT EXISTS pending_articles(url TEXT PRIMARY KEY,title TEXT NOT NULL,reason TEXT NOT NULL,discovered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE VIRTUAL TABLE IF NOT EXISTS concepts_fts USING fts5(id UNINDEXED,title,aliases,definition,keywords,tokenize='unicode61');`);
 db.exec('BEGIN');try{for(const s of seed.sources)db.prepare('INSERT OR IGNORE INTO sources VALUES(?,?,?,?)').run(s.id,s.url,s.title,s.checkedAt);
 for(const c of seed.concepts){if(db.prepare('SELECT id FROM concepts WHERE id=?').get(c.id))continue;saveConcept(db,c,'seed');}db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}migrate(db);return db;
}
export function saveConcept(db,c,actor='import'){
 if(!c.id||!c.slug||!c.title||!c.definition||!c.sources?.length)throw Error('Missing required concept fields');
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.slug)||c.slug.length>100)throw Error('Invalid stable slug');
 if(![c.aliases,c.categories,c.topics,c.sources,c.keywords,c.generations].every(Array.isArray)||![...c.aliases,...c.categories,...c.topics,...c.sources,...c.keywords].every(x=>typeof x==='string'))throw Error('Invalid concept arrays');
 const old=db.prepare('SELECT * FROM concepts WHERE id=?').get(c.id);if(old?.editorial_lock&&actor!=='editor')return false;
 if(old&&old.slug!==c.slug)throw Error('Persistent slug cannot be changed without a redirect migration');
 const names=[...new Set([c.title,...c.aliases].map(normalize).filter(Boolean))];for(const name of names){const collision=db.prepare('SELECT concept_id FROM aliases WHERE normalized=?').get(name);if(collision&&collision.concept_id!==c.id)throw Error(`Duplicate alias: ${name}`);}
 for(const id of c.sources)if(!db.prepare('SELECT id FROM sources WHERE id=?').get(id))throw Error(`Unknown source: ${id}`);
 const payload=JSON.stringify(c);if(old?.payload===payload)return false;
 db.exec('SAVEPOINT save_concept');try{
 db.prepare(`INSERT INTO concepts(id,slug,title,definition,payload,editorial_lock) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,definition=excluded.definition,payload=excluded.payload,editorial_lock=excluded.editorial_lock,updated_at=CURRENT_TIMESTAMP`).run(c.id,old?.slug||c.slug,c.title,c.definition,payload,actor==='editor'?1:old?.editorial_lock||0);
 db.prepare('DELETE FROM aliases WHERE concept_id=?').run(c.id);for(const n of names)db.prepare('INSERT INTO aliases VALUES(?,?)').run(n,c.id);
 db.prepare('DELETE FROM concept_sources WHERE concept_id=?').run(c.id);for(const s of c.sources)db.prepare('INSERT INTO concept_sources VALUES(?,?)').run(c.id,s);
 db.prepare('DELETE FROM concepts_fts WHERE id=?').run(c.id);db.prepare('INSERT INTO concepts_fts VALUES(?,?,?,?,?)').run(c.id,c.title,c.aliases.join(' '),c.definition,c.keywords.join(' '));
 db.prepare('INSERT INTO revisions(concept_id,old_payload,new_payload,actor) VALUES(?,?,?,?)').run(c.id,old?.payload||null,payload,actor);db.exec('RELEASE save_concept');return true;
 }catch(e){db.exec('ROLLBACK TO save_concept; RELEASE save_concept');throw e;}
}
export const allConcepts=db=>db.prepare('SELECT payload FROM concepts ORDER BY title').all().map(r=>JSON.parse(r.payload)).filter(c=>!c.hidden);
export function search(db,{q='',category='',collection='',generation=''}={}){q=q.slice(0,160);let hits=new Set();const tokens=normalize(q).split(' ').filter(Boolean);if(tokens.length){const match=tokens.map(t=>'"'+t+'"*').join(' AND ');hits=new Set(db.prepare('SELECT id FROM concepts_fts WHERE concepts_fts MATCH ? LIMIT 200').all(match).map(x=>x.id));}
 return allConcepts(db).filter(c=>(!category||c.categories.includes(category))&&(!collection||c.topics.includes(collection))&&(!generation||c.generations.some(g=>g.id===generation))).map(c=>({c,score:Math.max(score(c,q),score(c,semanticQuery(q))*.85,hits.has(c.id)?45:0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.c.title.localeCompare(b.c.title,'ru')).map(x=>x.c);
}
export function wordOfDay(cards,date=new Date()){const sorted=[...cards].sort((a,b)=>a.id.localeCompare(b.id));return sorted[Math.floor(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())/86400000)%sorted.length];}
