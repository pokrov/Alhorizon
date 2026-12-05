import 'server-only';
import Database from 'better-sqlite3';
import {mkdirSync,chmodSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import type {Answers} from './recommend';

export const localDatabaseEnabled=process.env.AI_HORIZON_LOCAL_DATABASE==='1' && !process.env.NETLIFY;
const databasePath=resolve(process.cwd(),process.env.AI_HORIZON_LOCAL_DATABASE_PATH||'.data/ai-horizon.sqlite');
let database:Database.Database|undefined;
function open(){
  if(!localDatabaseEnabled)throw new Error('La base locale n’est pas activée.');
  if(database)return database;
  mkdirSync(dirname(databasePath),{recursive:true,mode:0o700});
  const db=new Database(databasePath);
  chmodSync(databasePath,0o600);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    create table if not exists diagnostic_leads (
      id text primary key,
      name text not null,
      email text not null,
      phone text not null default '',
      city text not null default '',
      consent integer not null check(consent=1),
      created_at text not null
    );
    create table if not exists diagnostic_responses (
      id text primary key,
      lead_id text references diagnostic_leads(id) on delete set null,
      answers text not null,
      recommendation text not null,
      profile text not null default '',
      experience text not null default '',
      budget text not null default '',
      preferred_schedule text not null default '',
      created_at text not null
    );
    create index if not exists diagnostic_responses_created_idx on diagnostic_responses(created_at);
    create index if not exists diagnostic_responses_lead_idx on diagnostic_responses(lead_id);
  `);
  database=db;
  return db;
}
export function saveLocalDiagnostic(answers:Answers,recommendation:Record<string,unknown>,contact:{name:string;email:string;phone:string;consent:boolean}){
  const db=open();
  const now=new Date().toISOString();
  const id=randomUUID();
  const save=db.transaction(()=>{
    let leadId:string|null=null;
    if(contact.consent&&contact.name.trim()&&contact.email.trim()){
      leadId=randomUUID();
      db.prepare('insert into diagnostic_leads(id,name,email,phone,city,consent,created_at) values(?,?,?,?,?,1,?)').run(leadId,contact.name.trim(),contact.email.trim(),contact.phone.trim(),String(answers.city||''),now);
    }
    db.prepare('insert into diagnostic_responses(id,lead_id,answers,recommendation,profile,experience,budget,preferred_schedule,created_at) values(?,?,?,?,?,?,?,?,?)').run(id,leadId,JSON.stringify(answers),JSON.stringify(recommendation),String(answers.profile||''),String(answers.experience||''),String(answers.budget||''),String(answers.schedule||''),now);
  });
  save();
  return id;
}
