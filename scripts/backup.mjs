import {backup} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {openDB,root} from '../src/db.mjs';
const db=openDB();const dir=resolve(root,'var/backups');mkdirSync(dir,{recursive:true});const path=resolve(dir,new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite');await backup(db,path);db.close();console.log(path);
