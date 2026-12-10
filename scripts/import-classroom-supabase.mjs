// Additive migration: never upserts or deletes destination records.
import Database from 'better-sqlite3';
import {createClient} from '@supabase/supabase-js';
import {readFile} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
const source=resolve(process.env.AI_HORIZON_LOCAL_DATABASE_PATH||'.data/ai-horizon.sqlite');
const db=new Database(source,{readonly:true,fileMustExist:true});
const exists=table=>!!db.prepare("select name from sqlite_master where type='table' and name=?").get(table);
const rows=table=>exists(table)?db.prepare(`select * from ${table}`).all():[];
const records=rows('classroom_records').map(r=>({...r,data:JSON.parse(r.data)}));
const byId=new Map(records.map(r=>[r.id,r]));
for(const c of rows('classroom_courses'))if(!byId.has(c.id))byId.set(c.id,{id:c.id,kind:'course',data:{...JSON.parse(c.data),id:c.id}});
const people=rows('classroom_people'),questions=rows('classroom_questions');
for(const s of rows('classroom_sessions'))if(!byId.has(s.id)){const c=s.course_snapshot?JSON.parse(s.course_snapshot):byId.get(s.course_id)?.data;if(!c)throw Error('Missing legacy course: '+s.course_id);byId.set(s.id,{id:s.id,kind:'session',invite_hash:s.invite_hash,data:{id:s.id,courseId:s.course_id,course:c,state:s.state,activityIndex:s.activity_index,slide:1,follow:true,released:1,joining:!!s.joining,inviteHash:s.invite_hash,expires:s.expires,createdAt:s.created_at,people:people.filter(p=>p.session_id===s.id).map(p=>({id:p.id,name:p.name,credentialHash:p.credential_hash,joinedAt:p.joined_at})),questions:questions.filter(q=>q.session_id===s.id).map(q=>({id:q.id,text:q.text,participantId:q.participant_id,visible:!!q.visible,answered:!!q.answered,createdAt:Date.parse(q.created_at)})),answers:[],quizzes:{},runs:{},events:[]}})}
const quizzes=rows('live_quizzes'),sessions=rows('live_sessions'),participants=rows('live_participants'),answers=rows('live_answers');
console.log(JSON.stringify({source,classroomRecords:byId.size,quizzes:quizzes.length,quizSessions:sessions.length,quizParticipants:participants.length,quizAnswers:answers.length,apply:process.argv.includes('--apply')}));
if(!process.argv.includes('--apply')){console.log('Dry run only. Back up the source and verify the destination before using --apply.');db.close();process.exit(0)}
for(const key of ['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY'])if(!process.env[key])throw Error('Missing '+key);
const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const {data:admins,error}=await client.from('admin_profiles').select('id');if(error||admins?.length!==1)throw Error('Destination must have exactly one admin_profile.');
const owner=admins[0].id;
async function insertMissing(table,value){const found=await client.from(table).select('id').eq('id',value.id).maybeSingle();if(found.error)throw Error('Cannot read destination '+table);if(found.data)return false;const r=await client.from(table).insert(value);if(r.error)throw Error(`Insert failed for ${table} ${value.id}: ${r.error.code}`);return true}
// Quiz history is copied before classroom snapshots that may reference the library.
for(const q of quizzes)await insertMissing('live_quizzes',{id:q.id,owner_id:owner,title:q.title,description:q.description||'',topic:q.topic||'',audience:q.audience||'',language:q.language,questions:JSON.parse(q.questions),status:q.status||'published',created_at:q.created_at,updated_at:q.updated_at||q.created_at});
for(const s of sessions)await insertMissing('live_sessions',{...s,owner_id:owner,deadline:s.deadline?new Date(s.deadline).toISOString():null});
for(const p of participants)await insertMissing('live_participants',p);
for(const a of answers)await insertMissing('live_answers',{...a,payload:a.payload?JSON.parse(a.payload):null,approved:a.approved===2?null:a.approved!==0});
for(const r of byId.values()){
 if(r.kind==='material'){const path=join(dirname(source),'classroom-materials',r.data.path);const bytes=await readFile(path);const uploaded=await client.storage.from('classroom-materials').upload(r.data.path,bytes,{contentType:'application/pdf',upsert:false});if(uploaded.error&&String(uploaded.error.statusCode)!=='409')throw Error('PDF upload failed: '+r.id)}
 await insertMissing('classroom_records',{id:r.id,kind:r.kind,data:r.data,revision:r.revision||0,invite_hash:r.invite_hash||r.data.inviteHash||null});
}
db.close();console.log('Additive import completed. Existing destination rows were left unchanged.');
