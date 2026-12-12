import {openDB} from '../src/db.mjs';
import {sync} from '../src/sync.mjs';
const db=openDB();try{const enabled=db.prepare("SELECT value FROM settings WHERE key='nen_import'").get()?.value??process.env.NEN_IMPORT_ENABLED;if(enabled!=='true'){console.log('Импорт выключен. NEN_IMPORT_ENABLED=true или настройка редактора включает его.');}else console.log(JSON.stringify(await sync(db)));}catch(e){console.error('Import failed:',e.message);process.exitCode=1;}finally{db.close();}
