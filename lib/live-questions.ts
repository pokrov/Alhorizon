import type {Question,AnswerInput} from './live-schema';
import {LiveDomainError} from './live-errors';
const bad=():never=>{throw new LiveDomainError('VALIDATION_ERROR','Réponse invalide pour cette question.',400)};
export function evaluateAnswer(question:Question,input:AnswerInput){
  const {type,options,points}=question;
  if(['single','true_false','poll'].includes(type)){
    const i=input.optionIndex;if(i===undefined||!Number.isInteger(i)||i<0||i>=options.length)bad();
    return {optionIndex:i!,payload:{optionIndex:i},points:type==='poll'?0:i===question.correct?points:0};
  }
  if(type==='multiple'){
    const selections=input.selections??[];if(!selections?.length||new Set(selections).size!==selections.length||selections.some(i=>!Number.isInteger(i)||i<0||i>=options.length))bad();
    const correct=question.correctAnswers||[];const hits=selections.filter(i=>correct.includes(i)).length;const misses=selections.length-hits;
    const awarded=question.partialScoring?Math.round(points*Math.max(0,hits-misses)/correct.length):hits===correct.length&&misses===0?points:0;
    return {optionIndex:-1,payload:{selections:[...selections].sort((a,b)=>a-b)},points:awarded};
  }
  if(type==='word_cloud'||type==='open_text'){
    const text=input.text?.trim().replace(/\s+/g,' ');if(!text||text.length>(type==='word_cloud'?80:2000))bad();
    return {optionIndex:-1,payload:{text},points:0};
  }
  if(type==='rating'){
    const value=input.value;if(value===undefined||!Number.isInteger(value)||value<question.ratingMin||value>question.ratingMax)bad();
    return {optionIndex:-1,payload:{value},points:0};
  }
  if(type==='ranking'){
    const order=input.order??[];if(!order||order.length!==options.length||new Set(order).size!==order.length||order.some(i=>!Number.isInteger(i)||i<0||i>=options.length))bad();
    return {optionIndex:-1,payload:{order},points:question.correctOrder&&order.every((v,i)=>v===question.correctOrder?.[i])?points:0};
  }
  if(type==='numeric'){
    const value=input.value;if(value===undefined||!Number.isFinite(value))bad();
    return {optionIndex:-1,payload:{value},points:Math.abs(value!-question.correctNumber!)<=question.tolerance?points:0};
  }
  return bad();
}
export type AnswerRecord={option_index:number;payload?:AnswerInput|null;participant_id:string;points:number;elapsed_ms:number};
export function aggregate(question:Question,answers:AnswerRecord[]){
  if(['single','true_false','poll'].includes(question.type))return {kind:'choices',distribution:question.options.map((label,i)=>({label,count:answers.filter(a=>a.option_index===i).length}))};
  if(question.type==='multiple')return {kind:'multiple',distribution:question.options.map((label,i)=>({label,count:answers.filter(a=>a.payload?.selections?.includes(i)).length}))};
  if(question.type==='word_cloud'){const counts=new Map<string,number>();for(const answer of answers){const word=answer.payload?.text?.trim().toLocaleLowerCase();if(word)counts.set(word,(counts.get(word)||0)+1)}return {kind:'word_cloud',words:[...counts].map(([text,count])=>({text,count})).sort((a,b)=>b.count-a.count)}}
  if(question.type==='open_text')return {kind:'open_text',texts:answers.map(a=>a.payload?.text).filter((v):v is string=>typeof v==='string')};
  if(question.type==='rating'){const values=answers.map(a=>a.payload?.value).filter((v):v is number=>typeof v==='number');return {kind:'rating',average:values.length?values.reduce((n,v)=>n+v,0)/values.length:0,distribution:Array.from({length:question.ratingMax-question.ratingMin+1},(_,i)=>({label:String(i+question.ratingMin),count:values.filter(v=>v===i+question.ratingMin).length}))}}
  if(question.type==='ranking'){const sums=question.options.map((label,i)=>({label,averageRank:answers.length?answers.reduce((n,a)=>n+(a.payload?.order?.indexOf(i)??0)+1,0)/answers.length:0}));return {kind:'ranking',ranking:sums.sort((a,b)=>a.averageRank-b.averageRank)}}
  const values=answers.map(a=>a.payload?.value).filter((v):v is number=>typeof v==='number');return {kind:'numeric',values,average:values.length?values.reduce((n,v)=>n+v,0)/values.length:0};
}
