import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID,scryptSync} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import Database from 'better-sqlite3';

const dir=mkdtempSync(join(tmpdir(),'alh-load-'));
const dbPath=join(dir,'load.sqlite');
const base='http://127.0.0.1:3220';
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--port','3220'],{cwd:process.cwd(),env:{...process.env,AI_HORIZON_LOCAL_DATABASE:'1',AI_HORIZON_LOCAL_DATABASE_PATH:dbPath,AI_HORIZON_LOCAL_SESSION_SECRET:'load-test-secret-at-least-thirty-two-characters',AI_HORIZON_STORAGE:''},stdio:'ignore'});
const percentile=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.ceil(a.length*p)-1)].toFixed(0);
async function request(path,{method='GET',body,cookie,ip}={}){
  const started=performance.now();
  const res=await fetch(base+path,{method,headers:{...(body?{'content-type':'application/json'}:{}),...(cookie?{cookie}:{}),...(ip?{'x-forwarded-for':ip}:{})},body:body?JSON.stringify(body):undefined});
  const data=await res.json().catch(()=>null);
  return {status:res.status,data,cookie:res.headers.get('set-cookie')?.split(';')[0],ms:performance.now()-started};
}
try{
  let ready=false;for(let i=0;i<80;i++){try{await fetch(base+'/api/live/sessions/nope');ready=true;break}catch{await new Promise(r=>setTimeout(r,250))}}assert.ok(ready,'server startup');
  const db=new Database(dbPath),salt='load-test-salt';db.prepare('insert into local_admins(username,password_hash,password_salt,created_at) values(?,?,?,?)').run('trainer',scryptSync('test-password',salt,64).toString('hex'),salt,new Date().toISOString());db.close();
  const login=await request('/api/admin/local-login',{method:'POST',body:{username:'trainer',password:'test-password'}});assert.equal(login.status,200);const trainer=login.cookie;
  const quiz=await request('/api/live/quizzes',{method:'POST',cookie:trainer,body:{title:'Test de charge local',language:'fr',questions:[{id:randomUUID(),type:'single',text:'Choisissez la bonne réponse',options:['Oui','Non'],correct:0,seconds:60,points:100}]}});assert.equal(quiz.status,201);
  for(const count of [10,50,100]){
    const session=await request('/api/live/sessions',{method:'POST',cookie:trainer,body:{quizId:quiz.data.id}});assert.equal(session.status,201);const id=session.data.id;
    const joined=await Promise.all(Array.from({length:count},(_,i)=>request('/api/live/join',{method:'POST',body:{code:session.data.code,name:`Charge ${count}-${i}`},ip:`10.${count}.${Math.floor(i/250)}.${i%250+1}`})));
    const joinErrors=joined.filter(x=>x.status!==200);assert.equal(joinErrors.length,0,JSON.stringify(joinErrors.slice(0,3)));
    const start=await request(`/api/live/sessions/${id}/control`,{method:'POST',cookie:trainer,body:{action:'start'}});assert.equal(start.status,200);
    const visible=await Promise.all(joined.map(x=>request(`/api/live/sessions/${id}`,{cookie:x.cookie})));
    assert.ok(visible.every(x=>x.status===200&&x.data?.session?.state==='active_question'),JSON.stringify(visible.filter(x=>x.status!==200||x.data?.session?.state!=='active_question').slice(0,3)));
    const answered=await Promise.all(joined.map(x=>request(`/api/live/sessions/${id}/answer`,{method:'POST',cookie:x.cookie,body:{optionIndex:0}})));
    const answerErrors=answered.filter(x=>x.status!==200);assert.equal(answerErrors.length,0,JSON.stringify(answerErrors.slice(0,3)));
    const state=await request(`/api/live/sessions/${id}?view=trainer`,{cookie:trainer});assert.equal(state.data.answerCount,count);
    console.log(JSON.stringify({participants:count,join:{p50:percentile(joined.map(x=>x.ms),.5),p95:percentile(joined.map(x=>x.ms),.95)},state:{p50:percentile(visible.map(x=>x.ms),.5),p95:percentile(visible.map(x=>x.ms),.95)},answer:{p50:percentile(answered.map(x=>x.ms),.5),p95:percentile(answered.map(x=>x.ms),.95)},errors:joinErrors.length+answerErrors.length}));
  }
}finally{server.kill('SIGTERM');rmSync(dir,{recursive:true,force:true})}
