import Database from 'better-sqlite3';
import {randomBytes,scryptSync} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,chmodSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
const password=process.env.AI_HORIZON_ADMIN_INITIAL_PASSWORD;
const username=process.env.AI_HORIZON_ADMIN_USERNAME||'admin';
if(!password||password.length<12){console.error('Définir AI_HORIZON_ADMIN_INITIAL_PASSWORD (12 caractères minimum).');process.exit(1)}
const envPath=resolve('.env.local');let env='';try{env=readFileSync(envPath,'utf8')}catch{}
if(!/AI_HORIZON_LOCAL_DATABASE=1/.test(env))env+='\nAI_HORIZON_LOCAL_DATABASE=1\n';
if(!/AI_HORIZON_LOCAL_SESSION_SECRET=/.test(env))env+=`AI_HORIZON_LOCAL_SESSION_SECRET=${randomBytes(48).toString('hex')}\n`;
writeFileSync(envPath,env,{mode:0o600});chmodSync(envPath,0o600);
const path=resolve('.data/ai-horizon.sqlite');mkdirSync(dirname(path),{recursive:true,mode:0o700});
const db=new Database(path);chmodSync(path,0o600);
db.exec('create table if not exists local_admins(username text primary key,password_hash text not null,password_salt text not null,created_at text not null)');
const salt=randomBytes(16).toString('hex');const hash=scryptSync(password,salt,64).toString('hex');
db.prepare('insert into local_admins(username,password_hash,password_salt,created_at) values(?,?,?,?) on conflict(username) do update set password_hash=excluded.password_hash,password_salt=excluded.password_salt').run(username,hash,salt,new Date().toISOString());
db.close();console.log(`Compte administrateur local « ${username} » configuré. Mot de passe conservé uniquement sous forme de hachage.`);
