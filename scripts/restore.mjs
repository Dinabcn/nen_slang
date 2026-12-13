import {DatabaseSync} from 'node:sqlite';
import {copyFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
const source=process.argv[2];if(!source)throw Error('Укажите файл резервной копии. Сначала остановите сервер и импорт.');
const target=resolve(process.env.DB_PATH||'var/encyclopedia.sqlite');const backup=resolve(source);if(target===backup)throw Error('Источник и рабочая база должны различаться.');
if(existsSync(target+'-wal')||existsSync(target+'-shm'))throw Error('Обнаружены WAL/SHM. Остановите все процессы сервиса перед восстановлением.');
const check=new DatabaseSync(backup,{readOnly:true});try{if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Резервная копия не прошла проверку целостности.');if(!check.prepare("SELECT name FROM sqlite_master WHERE name='concepts'").get())throw Error('Это не база энциклопедии.');}finally{check.close();}
mkdirSync(dirname(target),{recursive:true});if(existsSync(target))renameSync(target,target+'.before-restore-'+Date.now());copyFileSync(backup,target);console.log('База восстановлена. Предыдущий файл сохранен рядом. Запустите сервис.');
