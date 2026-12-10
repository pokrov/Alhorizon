import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHmac} from 'node:crypto';
import {chromium} from 'playwright';
const port=3223,base=`http://127.0.0.1:${port}`,secret='configuration-test-session-secret-with-32-characters';
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--port',String(port)],{cwd:process.cwd(),env:{...process.env,AI_HORIZON_LOCAL_DATABASE:'0',AI_HORIZON_STORAGE:'netlify',AI_HORIZON_ADMIN_USERNAME:'trainer',AI_HORIZON_ADMIN_SESSION_SECRET:secret,NEXT_PUBLIC_SUPABASE_URL:'',NEXT_PUBLIC_SUPABASE_ANON_KEY:'',SUPABASE_SERVICE_ROLE_KEY:''},stdio:'ignore'});
let browser;
try{
 let ready=false;for(let i=0;i<80;i++){try{await fetch(base+'/');ready=true;break}catch{await new Promise(r=>setTimeout(r,250))}}assert.ok(ready);
 const payload=Buffer.from(JSON.stringify({u:'trainer',exp:Date.now()+60000})).toString('base64url'),mac=createHmac('sha256',secret).update(payload).digest('base64url');
 browser=await chromium.launch({headless:true});const context=await browser.newContext();await context.addCookies([{name:'ai_horizon_admin',value:`${payload}.${mac}`,url:base}]);const page=await context.newPage();await page.goto(base+'/admin/live');await page.getByRole('heading',{name:'Activer vos classes en ligne'}).waitFor();for(const name of ['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY'])await page.getByText(name,{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Créer un cours'}).count(),0);assert.equal(await page.getByText('Votre premier cours',{exact:true}).count(),0);assert.equal(await page.getByText('Une erreur est survenue. Veuillez réessayer.',{exact:true}).count(),0);const response=await context.request.get(base+'/api/classroom/quizzes');assert.equal(response.status(),503);assert.match((await response.json()).error.message,/Configurez Supabase/);await page.screenshot({path:'/tmp/alh-classroom-configuration.png'});console.log('Unconfigured hosted-mode browser passed: authenticated configuration screen, missing variable names, no false empty state, quiz API 503 instead of 500.');
}finally{await browser?.close();server.kill('SIGTERM')}
