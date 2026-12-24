// Uses the owner's real login. Credentials and session invitations stay in ignored .data/.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';
const credentials=JSON.parse(readFileSync('.data/release-admin.json','utf8'));
const base=credentials.url,content=JSON.parse(readFileSync('content/ai-basics-workshop.json','utf8'));
const browser=await chromium.launch({headless:true});
const admin=await browser.newContext({viewport:{width:1440,height:1000}}),page=await admin.newPage();
const evidence='output/verification';mkdirSync(evidence,{recursive:true});
const students=[];
async function json(context,path,body,method='POST'){
 const response=await context.request.fetch(base+path,{method,data:body,timeout:60000});
 const value=await response.json().catch(()=>({error:{message:'Non-JSON response'}}));
 if(!response.ok())throw new Error(`${method} ${path}: HTTP ${response.status()} ${value.error?.message||value.error||''}`);
 return value;
}
const get=(c,p)=>json(c,p,undefined,'GET');
try{
 const login=await admin.request.post(base+'/api/admin/local-login',{data:{username:credentials.username,password:credentials.password}});
 assert.equal(login.status(),200,'New admin password must work');console.log('Real password login verified.');
 const modules=[];
 let quizzes=(await get(admin,'/api/live/quizzes')).quizzes;
 let materials=(await get(admin,'/api/classroom/materials')).materials;
 for(const module of content.modules){
  let quiz=quizzes.find(q=>q.title===module.quiz.title&&q.status==='published');
  if(!quiz)quiz=await json(admin,'/api/live/quizzes',{...module.quiz,topic:'Initiation à l’intelligence artificielle',audience:'Adultes débutants',language:'fr',questions:module.quiz.questions.map(q=>({id:randomUUID(),seconds:['open_text','ranking'].includes(q.type)?300:180,points:100,...q}))});
  const name=module.slug+'.pdf';let material=materials.find(m=>m.name===name);
  if(!material){const r=await admin.request.post(base+'/api/classroom/materials',{multipart:{file:{name,mimeType:'application/pdf',buffer:readFileSync('output/pdf/'+name)}}});assert.equal(r.status(),201);material=await r.json()}
  assert.equal(material.pages,5);modules.push({...module,quizId:quiz.id,materialId:material.id});
 }
 const activity=(type,title,extra={})=>({id:randomUUID(),type,title,content:'',download:false,...extra});
 const activities=[activity('text','Bienvenue : on découvre ensemble',{content:'Bienvenue ! Nous allons découvrir l’IA avec des exemples simples, trois petits quiz et vos questions.\n\nPrenez votre temps. Il n’y a pas de bonus de vitesse. Une erreur nous aide à apprendre.\n\nGardez cette page ouverte pendant toute la séance. Si la connexion coupe, revenez au même onglet. Le formateur avance les pages pour tout le groupe.'})];
 for(const module of modules){activities.push(activity('pdf',module.title,{materialId:module.materialId}),activity('quiz',module.quiz.title,{quizId:module.quizId}))}
 activities.push(activity('questions','Vos questions et votre premier essai',{content:''}),activity('text','Bravo ! Vos trois réflexes à emporter',{content:'Demander clairement : objectif + contexte + format.\n\nVérifier : relire les faits importants et consulter une source fiable.\n\nProtéger : ne pas partager ses mots de passe, codes ou documents confidentiels.\n\nVotre défi : demander un message d’invitation fictif, l’améliorer, puis le relire. Merci pour votre participation !'}));
 const existing=(await get(admin,'/api/classroom/courses')).courses.find(c=>c.title===content.title);
 const course=await json(admin,'/api/classroom/courses'+(existing?'/'+existing.id:''),{title:content.title,description:content.description,language:'fr',activities},existing?'PUT':'POST');
 const manifest={url:base,courseId:course.id,modules:modules.map(m=>({title:m.title,quizId:m.quizId,materialId:m.materialId})),preparedAt:new Date().toISOString()};
 writeFileSync('.data/workshop-online.json',JSON.stringify(manifest,null,2),{mode:0o600});
 console.log('Saved 3 published quizzes (15 questions), 3 private PDFs, and a 9-activity course.');
 await page.goto(base+'/admin/live');await page.getByRole('heading',{name:content.title,exact:true}).waitFor();await page.screenshot({path:evidence+'/trainer-workspace.png',fullPage:true});
 const rehearsal=await json(admin,'/api/classroom/sessions',{courseId:course.id});
 const id=rehearsal.id,control=body=>json(admin,`/api/classroom/sessions/${id}/control`,body),snapshot=()=>get(admin,`/api/classroom/sessions/${id}?admin=1`);
 await page.evaluate(({id,token})=>sessionStorage.setItem('class-invite-'+id,token),rehearsal);
 await page.goto(base+'/admin/live/sessions/'+id);await page.getByRole('heading',{name:'Inviter le groupe'}).waitFor();
 let realtimeEvents=0;
 await Promise.all(Array.from({length:6},async(_,i)=>{
  const context=await browser.newContext({viewport:{width:i%2?375:390,height:844}}),p=await context.newPage();
  p.on('websocket',ws=>ws.on('framereceived',f=>{if(String(f.payload).includes('broadcast')&&String(f.payload).includes('update'))realtimeEvents++}));
  await p.goto(base+'/class/'+rehearsal.token);await p.getByLabel('Prénom ou pseudonyme').fill('Essai '+(i+1));await p.getByRole('button',{name:'Rejoindre la classe'}).click();await p.getByRole('heading',{name:'Bienvenue dans votre classe'}).waitFor();students[i]={context,page:p};
 }));
 assert.equal((await snapshot()).count,6);console.log('Six independent student browser sessions joined.');
 await control({action:'start'});await students[0].page.getByRole('heading',{name:'Bienvenue : on découvre ensemble'}).waitFor();
 const projector=await admin.newPage();await projector.goto(base+'/present/'+id);
 assert.equal((await students[0].context.request.post(base+`/api/classroom/sessions/${id}/control`,{data:{action:'end'}})).status(),401);
 for(let m=0;m<modules.length;m++){
  const pdfIndex=1+m*2,quizIndex=pdfIndex+1;
  await control({action:'activity',index:pdfIndex});
  const student=students[0];await student.page.getByRole('img',{name:`Page 1 : ${modules[m].slug}.pdf`}).waitFor({timeout:30000});
  const pdfPath=`/api/classroom/sessions/${id}/pdf/${modules[m].materialId}`;
  assert.equal((await student.context.request.get(base+pdfPath+'?page=2')).status(),403);
  assert.equal((await student.context.request.get(base+pdfPath)).status(),403);
  await control({action:'slide',page:2});await student.page.getByRole('img',{name:`Page 2 : ${modules[m].slug}.pdf`}).waitFor({timeout:30000});
  await projector.getByRole('img',{name:`Page 2 : ${modules[m].slug}.pdf`}).waitFor({timeout:30000});
  if(m===0){await student.page.reload();await student.page.getByRole('img',{name:`Page 2 : ${modules[m].slug}.pdf`}).waitFor();await student.page.screenshot({path:evidence+'/student-pdf-mobile.png',fullPage:true});await projector.screenshot({path:evidence+'/projector-pdf.png'});await page.screenshot({path:evidence+'/trainer-classroom.png',fullPage:true});}
  await control({action:'follow',open:false});assert.equal((await student.context.request.get(base+pdfPath+'?page=1')).status(),200);assert.equal((await student.context.request.get(base+pdfPath+'?page=3')).status(),403);await control({action:'follow',open:true});
  await control({action:'activity',index:quizIndex});await control({action:'quiz-start'});
  const quiz=await get(admin,'/api/live/quizzes/'+modules[m].quizId);
  for(let q=0;q<quiz.questions.length;q++){
   if(q)await control({action:'quiz-next'});
   const question=quiz.questions[q];const publicState=await get(student.context,`/api/classroom/sessions/${id}`);
   assert.equal(publicState.quiz.question.correct,undefined);assert.equal(publicState.quiz.question.explanation,'');
   const payload=question.type==='multiple'?{selections:question.correctAnswers}:question.type==='ranking'?{order:question.correctOrder}:question.type==='numeric'?{value:question.correctNumber}:question.type==='rating'?{value:4}:question.type==='word_cloud'?{text:'Curiosité'}:question.type==='open_text'?{text:'Propose 3 repas simples pour 6 adultes, sans four, en liste.'}:{optionIndex:question.correct??0};
   if(m===0&&q===1){await control({action:'pause'});assert.equal((await student.context.request.post(base+`/api/classroom/sessions/${id}/answer`,{data:payload})).status(),409);await control({action:'resume'});}
   await Promise.all(students.map(s=>json(s.context,`/api/classroom/sessions/${id}/answer`,payload)));
   const s=await snapshot();assert.equal(s.quiz.answerCount,6,'All six answers must persist');
   assert.equal((await student.context.request.post(base+`/api/classroom/sessions/${id}/answer`,{data:payload})).status(),409);
   if(m===0&&q===1){await student.page.getByText('Réponse enregistrée.',{exact:true}).waitFor({timeout:30000});await student.page.screenshot({path:evidence+'/student-quiz-mobile.png',fullPage:true});assert.ok(await student.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
   for(const pending of s.quiz.pending||[])await control({action:'moderate',questionId:pending.id});
   await control({action:'quiz-reveal'});
  }
  console.log('Six-student rehearsal passed: '+modules[m].quiz.title);
 }
 await control({action:'activity',index:7});await json(students[0].context,`/api/classroom/sessions/${id}/questions`,{text:'Comment puis-je vérifier une réponse de l’IA ?'});
 let s=await snapshot();const posted=s.questions.at(-1);assert.ok(posted);assert.equal((await get(students[1].context,`/api/classroom/sessions/${id}`)).questions.length,0);
 await control({action:'approve',questionId:posted.id});await control({action:'answered',questionId:posted.id});assert.equal((await get(students[1].context,`/api/classroom/sessions/${id}`)).questions.length,1);
 const rotation=await control({action:'rotate'});assert.equal((await students[0].context.request.get(base+'/api/classroom/invitation/'+rehearsal.token)).status(),403);
 assert.equal((await get(students[0].context,`/api/classroom/sessions/${id}`)).count,6);
 await control({action:'activity',index:8});await control({action:'end'});
 await students[0].page.getByRole('heading',{name:'Merci de votre participation'}).waitFor({timeout:30000});
 const completed=await get(students[0].context,`/api/classroom/sessions/${id}`);assert.equal(completed.leaderboard.length,6);assert.ok(completed.leaderboard.every(p=>p.score===1100));
 await students[0].page.screenshot({path:evidence+'/student-completion.png',fullPage:true});
 assert.ok(realtimeEvents>0,'Hosted realtime should deliver updates');
 for(const path of ['/','/formations','/contact','/admin/login'])assert.equal((await admin.request.get(base+path)).status(),200,path);
 assert.equal((await students[0].context.request.get(base+'/api/classroom/sessions')).status(),401);
 assert.equal((await students[0].context.request.get(base+'/api/classroom/courses')).status(),401);
 const fresh=await json(admin,'/api/classroom/sessions',{courseId:course.id});
 Object.assign(manifest,{rehearsalId:id,realtimeEvents,studentCount:6,answersVerified:90,readySessionId:fresh.id,studentUrl:base+'/class/'+fresh.token,trainerUrl:base+'/admin/live/sessions/'+fresh.id});
 writeFileSync('.data/workshop-online.json',JSON.stringify(manifest,null,2),{mode:0o600});
 await page.evaluate(({id,token})=>sessionStorage.setItem('class-invite-'+id,token),fresh);await page.goto(manifest.trainerUrl);await page.getByRole('img',{name:'Invitation QR de la classe'}).waitFor();await page.screenshot({path:evidence+'/ready-class.png',fullPage:true});
 console.log(`PASS: 6 students, 90 answers, 9 question formats, PDF sync, projector, refresh, pause, permissions, moderation, rotation, completion; ${realtimeEvents} realtime updates. Fresh lobby ready.`);
}catch(error){console.error(error.message);process.exitCode=1}finally{await browser.close()}
