import {ZodError} from 'zod';

export type LiveErrorCode='VALIDATION_ERROR'|'UNAUTHORIZED'|'FORBIDDEN'|'NOT_FOUND'|'CONFLICT'|'RATE_LIMITED'|'UNAVAILABLE'|'INTERNAL_ERROR';
export type LiveApiError={success:false;error:{code:LiveErrorCode;message:string;fields?:Record<string,string>}};

export class LiveDomainError extends Error{
  constructor(public code:LiveErrorCode,message:string,public status=400){super(message)}
}

const fieldMessages:Record<string,string>={
  title:'Le titre doit contenir au moins 3 caractères.',
  language:'Choisissez une langue valide.',
  questions:'Ajoutez au moins une question.',
  code:'Saisissez un code de séance valide à 6 caractères.',
  name:'Saisissez un nom de 2 à 40 caractères.',
  optionIndex:'Sélectionnez une réponse valide.',
};
function issueMessage(path:string){
  if(/^questions\.\d+\.text$/.test(path))return `La question ${Number(path.split('.')[1])+1} doit contenir au moins 3 caractères.`;
  if(/^questions\.\d+\.options/.test(path))return 'Saisissez entre 2 et 6 réponses non vides.';
  if(/^questions\.\d+\.correct$/.test(path))return 'Choisissez une bonne réponse valide.';
  if(/^questions\.\d+\.seconds$/.test(path))return 'La durée doit être comprise entre 10 et 300 secondes.';
  if(/^questions\.\d+\.points$/.test(path))return 'Les points doivent être compris entre 0 et 10 000.';
  if(path==='activities')return 'Ajoutez au moins une activité complète.';
  if(/^activities\.\d+\.title$/.test(path))return 'Le titre de l’activité doit contenir au moins 3 caractères.';
  if(/^activities\.\d+\.content$/.test(path))return 'Vérifiez le contenu et utilisez une adresse HTTPS pour un lien.';
  return fieldMessages[path]||'Vérifiez ce champ.';
}
export function validationFields(error:ZodError){const fields:Record<string,string>={};for(const issue of error.issues){const path=issue.path.join('.');if(!fields[path])fields[path]=issueMessage(path)}return fields}
export function liveErrorResponse(error:unknown):{body:LiveApiError;status:number}{
  if(error instanceof ZodError)return {status:400,body:{success:false,error:{code:'VALIDATION_ERROR',message:'Veuillez corriger les champs indiqués.',fields:validationFields(error)}}};
  if(error instanceof LiveDomainError)return {status:error.status,body:{success:false,error:{code:error.code,message:error.message}}};
  console.error('Alhorizon Live request failed',error);
  return {status:500,body:{success:false,error:{code:'INTERNAL_ERROR',message:'Une erreur est survenue. Veuillez réessayer.'}}};
}
