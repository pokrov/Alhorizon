import 'server-only';
import Database from 'better-sqlite3';
import {mkdirSync,chmodSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import type {Answers} from './recommend';

export const localDatabaseEnabled=process.env.AI_HORIZON_LOCAL_DATABASE==='1' && !process.env.NETLIFY;
const databasePath=resolve(process.cwd(),process.env.AI_HORIZON_LOCAL_DATABASE_PATH||'.data/ai-horizon.sqlite');
let database:Database.Database|undefined;
export function localDb(){
  if(!localDatabaseEnabled)throw new Error('La base locale n’est pas activée.');
  if(database)return database;
  mkdirSync(dirname(databasePath),{recursive:true,mode:0o700});
  const db=new Database(databasePath);
  chmodSync(databasePath,0o600);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    create table if not exists diagnostic_leads (
      id text primary key,name text not null,email text not null,phone text not null default '',
      city text not null default '',consent integer not null check(consent=1),created_at text not null
    );
    create table if not exists diagnostic_responses (
      id text primary key,lead_id text references diagnostic_leads(id) on delete set null,
      answers text not null,recommendation text not null,profile text not null default '',
      experience text not null default '',budget text not null default '',preferred_schedule text not null default '',created_at text not null
    );
    create table if not exists local_leads (
      id text primary key,kind text not null check(kind in ('contact','registration','inquiry')),
      name text not null,email text not null,phone text not null default '',city text not null default '',
      profession text not null default '',course text not null default '',schedule text not null default '',
      message text not null default '',organization text not null default '',participants text not null default '',
      dates text not null default '',status text not null default 'Nouveau',note text not null default '',
      dedupe_key text not null,consent integer not null check(consent=1),created_at text not null
    );
    create table if not exists local_admins (
      username text primary key,password_hash text not null,password_salt text not null,created_at text not null
    );
    create table if not exists local_login_attempts (
      username text primary key,attempts integer not null default 0,locked_until text
    );
    create index if not exists diagnostic_responses_created_idx on diagnostic_responses(created_at);
    create index if not exists diagnostic_responses_lead_idx on diagnostic_responses(lead_id);
    create index if not exists local_leads_created_idx on local_leads(created_at);
    create index if not exists local_leads_dedupe_idx on local_leads(dedupe_key,created_at);
  `);
  database=db;
  return db;
}
export function saveLocalDiagnostic(answers:Answers,recommendation:Record<string,unknown>,contact:{name:string;email:string;phone:string;consent:boolean}){
  const db=localDb(),now=new Date().toISOString(),id=randomUUID();
  db.transaction(()=>{
    let leadId:string|null=null;
    if(contact.consent&&contact.name.trim()&&contact.email.trim()){
      leadId=randomUUID();
      db.prepare('insert into diagnostic_leads(id,name,email,phone,city,consent,created_at) values(?,?,?,?,?,1,?)').run(leadId,contact.name.trim(),contact.email.trim(),contact.phone.trim(),String(answers.city||''),now);
    }
    db.prepare('insert into diagnostic_responses(id,lead_id,answers,recommendation,profile,experience,budget,preferred_schedule,created_at) values(?,?,?,?,?,?,?,?,?)').run(id,leadId,JSON.stringify(answers),JSON.stringify(recommendation),String(answers.profile||''),String(answers.experience||''),String(answers.budget||''),String(answers.schedule||''),now);
  })();
  return id;
}
export type LocalLead={name:string;email:string;phone:string;city:string;profession:string;course:string;schedule:string;message:string;organization:string;participants:string;dates:string;consent:boolean};
export function saveLocalLead(kind:'contact'|'registration'|'inquiry',lead:LocalLead){
  const db=localDb(),now=new Date().toISOString();
  const key=createHash('sha256').update(`${kind}|${lead.email.toLowerCase()}|${lead.course}|${lead.message.trim().slice(0,100)}`).digest('hex');
  const prior=db.prepare('select id from local_leads where dedupe_key=? and created_at>=? limit 1').get(key,new Date(Date.now()-15*60*1000).toISOString());
  if(prior)return {duplicate:true as const};
  const id=randomUUID();
  db.prepare('insert into local_leads(id,kind,name,email,phone,city,profession,course,schedule,message,organization,participants,dates,dedupe_key,consent,created_at) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)').run(id,kind,lead.name,lead.email,lead.phone,lead.city,lead.profession,lead.course,lead.schedule,lead.message,lead.organization,lead.participants,lead.dates,key,now);
  return {duplicate:false as const,id};
}
export function localDashboard(){
  const db=localDb();
  const diagnostics=db.prepare(`select d.id,d.profile,d.experience,d.budget,d.preferred_schedule,d.answers,d.recommendation,d.created_at,l.name,l.email,l.phone,l.city from diagnostic_responses d left join diagnostic_leads l on l.id=d.lead_id order by d.created_at desc limit 300`).all();
  const leads=db.prepare('select id,kind,name,email,phone,city,profession,course,schedule,message,organization,participants,dates,status,note,created_at from local_leads order by created_at desc limit 300').all();
  const counts={diagnostics:(db.prepare('select count(*) as n from diagnostic_responses').get() as {n:number}).n,contacts:(db.prepare("select count(*) as n from local_leads where kind='contact'").get() as {n:number}).n,registrations:(db.prepare("select count(*) as n from local_leads where kind='registration'").get() as {n:number}).n,inquiries:(db.prepare("select count(*) as n from local_leads where kind='inquiry'").get() as {n:number}).n};
  return {diagnostics,leads,counts};
}
export function updateLocalLead(id:string,status:string,note:string){
  const allowed=['Nouveau','À contacter','Contacté','Intéressé','Préinscrit','Confirmé','Non intéressé','Archivé'];
  if(!allowed.includes(status)||note.length>3000)throw new Error('Données invalides');
  const result=localDb().prepare('update local_leads set status=?,note=? where id=?').run(status,note,id);
  return result.changes>0;
}

export function deleteLocalLead(id:string){return localDb().prepare('delete from local_leads where id=?').run(id).changes>0}
