import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
const folder=resolve('var');mkdirSync(folder,{recursive:true});const file=resolve(folder,'admin-password');
if(existsSync(file))console.log('Пароль уже создан: var/admin-password. Имя пользователя: editor.');
else{writeFileSync(file,randomBytes(24).toString('base64url'),{mode:0o600,flag:'wx'});console.log('Пароль создан в var/admin-password (не включается в Git). Имя пользователя: editor. Откройте /admin.');}
