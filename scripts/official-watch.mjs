import {openDB} from '../src/db.mjs';
import {watchOfficial} from '../src/automation.mjs';
const db=openDB();try{console.log(JSON.stringify(await watchOfficial(db)));}finally{db.close();}
