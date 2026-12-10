import {NextRequest,NextResponse} from 'next/server';
import {currentLocalAdmin} from '@/lib/local-auth';
import {liveTrainer} from '@/lib/server';
import {liveAvailable,remoteLive,liveStore} from '@/lib/live-store';
import type {LiveTrainer} from '@/lib/live-store';
import {LiveDomainError,liveErrorResponse} from '@/lib/live-errors';
import {sameOrigin} from '@/lib/same-origin';
import {z} from 'zod';
import {answerSchema} from '@/lib/live-schema';
import {analyze} from '@/lib/live-analytics';

export const runtime='nodejs';
const joinAttempts=new Map<string,{count:number;until:number}>();
const cookieName=(id:string)=>`alh_live_${id.replaceAll('-','')}`;
const jsonError=(error:unknown)=>{const {body,status}=liveErrorResponse(error);return NextResponse.json(body,{status})};
const requireAvailable=()=>{if(!liveAvailable)throw new LiveDomainError('UNAVAILABLE','Alhorizon Live est temporairement indisponible.',503)};
async function requireTrainer():Promise<LiveTrainer>{const identity=remoteLive?await liveTrainer():await currentLocalAdmin();if(!identity)throw new LiveDomainError('UNAUTHORIZED','Votre session a expiré. Reconnectez-vous.',401);return remoteLive?identity as NonNullable<Awaited<ReturnType<typeof liveTrainer>>>:null}
const requireOrigin=(req:NextRequest)=>{if(!sameOrigin(req))throw new LiveDomainError('FORBIDDEN','Requête non autorisée.',403)};
const read=async(req:NextRequest)=>{try{return await req.json()}catch{throw new LiveDomainError('VALIDATION_ERROR','Vérifiez les données envoyées.',400)}};
const notFound=():never=>{throw new LiveDomainError('NOT_FOUND','Cette ressource est introuvable.',404)};
function csvCell(value:unknown){const text=String(value??'');const safe=/^\s*[=+@-]/.test(text)?"'"+text:text;return `"${safe.replaceAll('"','""')}"`}
function answerLabel(question:{options:string[];type:string},answer:{option_index:number;payload?:{selections?:number[];text?:string;value?:number;order?:number[]}|null}){
  const payload=answer.payload;
  if(question.type==='multiple')return (payload?.selections||[]).map(i=>question.options[i]).join(' ; ');
  if(question.type==='ranking')return (payload?.order||[]).map(i=>question.options[i]).join(' > ');
  if(question.type==='word_cloud'||question.type==='open_text')return payload?.text||'';
  if(question.type==='numeric'||question.type==='rating')return payload?.value??'';
  return question.options[answer.option_index]||'';
}
async function csvReport(trainer:LiveTrainer,id:string){const report=await liveStore.sessionReport(trainer,id);const rows=[['participant','score','question','type','answer','points','response_ms'].join(',')];for(const participant of report.participants){for(const answer of report.answers.filter(a=>a.participant_id===participant.id)){const question=report.quiz.questions[answer.question_index];rows.push([participant.name,participant.score,question.text,question.type,answerLabel(question,answer),answer.points,answer.elapsed_ms].map(csvCell).join(','))}}return new Response('\ufeff'+rows.join('\r\n'),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename=live-${report.session.code}.csv`,'Cache-Control':'no-store'}})}

export async function GET(req:NextRequest,{params}:{params:Promise<{path:string[]}>}){
  try{
    requireAvailable();const path=(await params).path;
    if(path[0]==='quizzes'&&path.length===1){const trainer=await requireTrainer();return NextResponse.json({quizzes:await liveStore.listQuizzes(trainer)})}
    if(path[0]==='quizzes'&&path.length===2){const trainer=await requireTrainer();const quiz=await liveStore.getQuiz(trainer,path[1]);if(!quiz)notFound();return NextResponse.json(quiz)}
    if(path[0]==='sessions'&&path.length===1){const trainer=await requireTrainer();return NextResponse.json({sessions:await liveStore.listSessions(trainer)})}
    if(path[0]==='sessions'&&path[1]){
      const id=path[1],view=req.nextUrl.searchParams.get('view');
      if(path[2]==='report'){const trainer=await requireTrainer();return NextResponse.json(analyze(await liveStore.sessionReport(trainer,id)))}
      if(path[2]==='csv'){const trainer=await requireTrainer();return csvReport(trainer,id)}
      if(path[2]==='xlsx'||path[2]==='pdf'){const trainer=await requireTrainer();const report=analyze(await liveStore.sessionReport(trainer,id));const {makeXlsx,makePdf}=await import('@/lib/live-exports');const bytes=path[2]==='xlsx'?makeXlsx(report):await makePdf(report);return new Response(Buffer.from(bytes),{headers:{'Content-Type':path[2]==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/pdf','Content-Disposition':`attachment; filename=live-${report.session.code}.${path[2]}`,'Cache-Control':'no-store'}})}
      if(path.length>2)notFound();
      if(view==='trainer'||view==='presenter'){const trainer=await requireTrainer();if(!await liveStore.requireSession(trainer,id))notFound()}
      const role=view==='trainer'?'trainer':view==='presenter'?'presenter':'participant';
      const result=await liveStore.snapshot(id,role,req.cookies.get(cookieName(id))?.value);
      if(!result)notFound();
      return NextResponse.json(result,{headers:{'Cache-Control':'no-store'}});
    }
    notFound();
  }catch(error){return jsonError(error)}
}

export async function POST(req:NextRequest,{params}:{params:Promise<{path:string[]}>}){
  try{
    requireAvailable();requireOrigin(req);const path=(await params).path,body=await read(req);
    if(path[0]==='quizzes'&&path.length===1){const trainer=await requireTrainer();return NextResponse.json(await liveStore.saveQuiz(trainer,body),{status:201})}
    if(path[0]==='quizzes'&&path[1]==='draft'&&path.length===2){const trainer=await requireTrainer();return NextResponse.json(await liveStore.saveDraft(trainer,body),{status:201})}
    if(path[0]==='quizzes'&&path[1]&&path[2]==='duplicate'&&path.length===3){const trainer=await requireTrainer();return NextResponse.json(await liveStore.duplicateQuiz(trainer,path[1]),{status:201})}
    if(path[0]==='quizzes'&&path[1]&&path[2]==='archive'&&path.length===3){const trainer=await requireTrainer();return NextResponse.json(await liveStore.archiveQuiz(trainer,path[1]))}
    if(path[0]==='sessions'&&path.length===1){const trainer=await requireTrainer();const {quizId}=z.object({quizId:z.uuid()}).parse(body);return NextResponse.json(await liveStore.createSession(trainer,quizId),{status:201})}
    if(path[0]==='join'&&path.length===1){
      const key=(req.headers.get('x-forwarded-for')||'local').split(',')[0],now=Date.now(),record=joinAttempts.get(key);
      if(record&&record.until>now&&record.count>=12)throw new LiveDomainError('RATE_LIMITED','Trop de tentatives. Réessayez dans une minute.',429);
      joinAttempts.set(key,{count:record&&record.until>now?record.count+1:1,until:now+60000});
      const parsed=z.object({code:z.string().regex(/^[A-Z0-9]{6}$/),name:z.string().trim().min(2).max(40)}).parse(body);
      const existingSession=await liveStore.getSessionByCode(parsed.code);
      const existingToken=existingSession?req.cookies.get(cookieName(existingSession.id))?.value:undefined;
      const joined=await liveStore.joinSession(parsed.code,parsed.name,existingToken);
      const res=NextResponse.json({sessionId:joined.session.id,name:joined.participant.name});
      res.cookies.set(cookieName(joined.session.id),joined.token,{httpOnly:true,sameSite:'lax',secure:req.nextUrl.protocol==='https:',path:'/api/live',maxAge:60*60*24});return res;
    }
    if(path[0]==='sessions'&&path[1]&&path[2]==='control'&&path.length===3){const trainer=await requireTrainer();const {action}=z.object({action:z.enum(['start','next','lock','reveal','leaderboard','end'])}).parse(body);return NextResponse.json(await liveStore.transition(trainer,path[1],action))}
    if(path[0]==='sessions'&&path[1]&&path[2]==='moderate'&&path.length===3){const trainer=await requireTrainer();const {answerId,approved}=z.object({answerId:z.uuid(),approved:z.boolean()}).parse(body);return NextResponse.json(await liveStore.moderateAnswer(trainer,path[1],answerId,approved))}
    if(path[0]==='sessions'&&path[1]&&path[2]==='answer'&&path.length===3){const answer=answerSchema.parse(body);const token=req.cookies.get(cookieName(path[1]))?.value;if(!token)throw new LiveDomainError('UNAUTHORIZED','Rejoignez la séance pour répondre.',401);return NextResponse.json(await liveStore.submitAnswer(path[1],token,answer))}
    notFound();
  }catch(error){return jsonError(error)}
}
export async function PUT(req:NextRequest,{params}:{params:Promise<{path:string[]}>}){try{requireAvailable();requireOrigin(req);const trainer=await requireTrainer();const path=(await params).path;if(path[0]!=='quizzes'||path.length!==2)notFound();const body=await read(req);return NextResponse.json(req.nextUrl.searchParams.get('draft')==='1'?await liveStore.saveDraft(trainer,body,path[1]):await liveStore.updateQuiz(trainer,path[1],body))}catch(error){return jsonError(error)}}
export async function DELETE(req:NextRequest,{params}:{params:Promise<{path:string[]}>}){try{requireAvailable();requireOrigin(req);const trainer=await requireTrainer();const path=(await params).path;if(path[0]!=='quizzes'||path.length!==2)notFound();return NextResponse.json(await liveStore.deleteQuiz(trainer,path[1]))}catch(error){return jsonError(error)}}
