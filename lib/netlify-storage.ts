import 'server-only';
import {getStore} from '@netlify/blobs';
import {fetch as nativeFetch} from 'undici';
import {createHash,randomUUID} from 'node:crypto';
import type {Answers} from './recommend';
import type {LocalLead} from './local-database';

export const netlifyStorageEnabled=process.env.AI_HORIZON_STORAGE==='netlify';
const blobFetch:typeof fetch=async(input,init)=>{const target=typeof input==='string'?input:input instanceof URL?input.toString():input.url;const url=new URL(target);try{return await nativeFetch(target,{...init,signal:AbortSignal.timeout(9000)} as Parameters<typeof nativeFetch>[1]) as unknown as Response}catch(error){console.error('Netlify Blobs request failed:',url.hostname,error instanceof Error?error.message:'unknown');throw error}};
export const netlifyStore=(name:string)=>getStore({name,consistency:'strong',fetch:blobFetch});
const leads=()=>netlifyStore('ai-horizon-leads');
const diagnostics=()=>netlifyStore('ai-horizon-diagnostics');
const dedupe=()=>netlifyStore('ai-horizon-dedupe');
export type StoredLead=LocalLead&{id:string;kind:'contact'|'registration'|'inquiry';status:string;note:string;created_at:string};
export type StoredDiagnostic={id:string;answers:Answers;recommendation:Record<string,unknown>;created_at:string;profile:string;experience:string;budget:string;preferred_schedule:string;name:string|null;email:string|null;phone:string|null;city:string|null};
export async function saveNetlifyLead(kind:'contact'|'registration'|'inquiry',lead:LocalLead){
  const hash=createHash('sha256').update(`${kind}|${lead.email.toLowerCase()}|${lead.course}|${lead.message.trim().slice(0,100)}`).digest('hex');
  const bucket=Math.floor(Date.now()/(15*60*1000));
  const keys=[`${bucket}/${hash}`,`${bucket-1}/${hash}`];
  const previous=await Promise.all(keys.map(k=>dedupe().get(k)));
  if(previous.some(Boolean))return {duplicate:true as const};
  const mark=await dedupe().setJSON(keys[0],{created_at:new Date().toISOString()},{onlyIfNew:true});
  if(!mark.modified)return {duplicate:true as const};
  const id=randomUUID();
  const row:StoredLead={...lead,id,kind,status:'Nouveau',note:'',created_at:new Date().toISOString()};
  try{await leads().setJSON(id,row,{onlyIfNew:true})}catch(e){await dedupe().delete(keys[0]);throw e}
  return {duplicate:false as const,id};
}
export async function saveNetlifyDiagnostic(answers:Answers,recommendation:Record<string,unknown>,contact:{name:string;email:string;phone:string;consent:boolean}){
  const id=randomUUID(),hasContact=contact.consent&&contact.name.trim()&&contact.email.trim();
  const row:StoredDiagnostic={id,answers,recommendation,created_at:new Date().toISOString(),profile:answers.profile||'',experience:answers.experience||'',budget:answers.budget||'',preferred_schedule:answers.schedule||'',name:hasContact?contact.name.trim():null,email:hasContact?contact.email.trim():null,phone:hasContact?contact.phone.trim():null,city:hasContact?answers.city||'':null};
  await diagnostics().setJSON(id,row,{onlyIfNew:true});return id;
}
export async function netlifyDashboard(){
  const [leadKeys,diagnosticKeys]=await Promise.all([leads().list(),diagnostics().list()]);
  const [leadRows,diagnosticRows]=await Promise.all([
    Promise.all(leadKeys.blobs.slice(-300).map(x=>leads().get(x.key,{type:'json'}) as Promise<StoredLead|null>)),
    Promise.all(diagnosticKeys.blobs.slice(-300).map(x=>diagnostics().get(x.key,{type:'json'}) as Promise<StoredDiagnostic|null>))
  ]);
  const ls=leadRows.filter((x):x is StoredLead=>Boolean(x)).sort((a,b)=>b.created_at.localeCompare(a.created_at));
  const ds=diagnosticRows.filter((x):x is StoredDiagnostic=>Boolean(x)).sort((a,b)=>b.created_at.localeCompare(a.created_at));
  return {leads:ls,diagnostics:ds.map(x=>({...x,answers:JSON.stringify(x.answers),recommendation:JSON.stringify(x.recommendation)})),counts:{diagnostics:diagnosticKeys.blobs.length,contacts:ls.filter(x=>x.kind==='contact').length,registrations:ls.filter(x=>x.kind==='registration').length,inquiries:ls.filter(x=>x.kind==='inquiry').length}};
}
export async function updateNetlifyLead(id:string,status:string,note:string){
  const allowed=['Nouveau','À contacter','Contacté','Intéressé','Préinscrit','Confirmé','Non intéressé','Archivé'];
  if(!allowed.includes(status)||note.length>3000)throw new Error('Données invalides');
  const entry=await leads().getWithMetadata(id,{type:'json',consistency:'strong'});
  if(!entry)return false;
  const row=entry.data as StoredLead;
  const result=await leads().setJSON(id,{...row,status,note},{onlyIfMatch:entry.etag});
  if(!result.modified)throw new Error('La demande a été modifiée entre-temps. Rechargez la page.');
  return true;
}

export async function deleteNetlifyLead(id:string){const existing=await leads().get(id,{type:'json'});if(!existing)return false;await leads().delete(id);return true;}
