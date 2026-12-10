import {z} from 'zod';
export const questionType=z.enum(['single','multiple','true_false','poll','word_cloud','open_text','rating','ranking','numeric']);
export const questionSchema=z.object({
  id:z.string().uuid(),type:questionType,text:z.string().trim().min(3).max(500),
  options:z.array(z.string().trim().min(1).max(200)).max(8).default([]),
  correct:z.number().int().min(0).optional(),correctAnswers:z.array(z.number().int().min(0)).optional(),
  partialScoring:z.boolean().default(false),correctOrder:z.array(z.number().int().min(0)).optional(),
  correctNumber:z.number().finite().optional(),tolerance:z.number().min(0).max(1000000).default(0),
  ratingMin:z.number().int().min(1).max(10).default(1),ratingMax:z.number().int().min(1).max(10).default(5),
  anonymous:z.boolean().default(false),
  seconds:z.number().int().min(10).max(300).default(30),points:z.number().int().min(0).max(10000).default(1000),
  explanation:z.string().max(1000).default(''),
}).superRefine((q,ctx)=>{
  const choices=['single','multiple','true_false','poll','ranking'];
  if(choices.includes(q.type)&&(q.options.length<2||q.options.length>(q.type==='ranking'?8:6)))ctx.addIssue({code:'custom',path:['options'],message:'Saisissez le nombre de réponses requis.'});
  if(q.type==='true_false'&&q.options.length!==2)ctx.addIssue({code:'custom',path:['options'],message:'Deux options sont requises.'});
  if(['single','true_false'].includes(q.type)&&(q.correct===undefined||q.correct>=q.options.length))ctx.addIssue({code:'custom',path:['correct'],message:'Choisissez une bonne réponse.'});
  if(q.type==='multiple'&&(!q.correctAnswers?.length||new Set(q.correctAnswers).size!==q.correctAnswers.length||q.correctAnswers.some(i=>i>=q.options.length)))ctx.addIssue({code:'custom',path:['correctAnswers'],message:'Choisissez au moins une bonne réponse valide.'});
  if(q.type==='ranking'&&q.correctOrder&&(q.correctOrder.length!==q.options.length||new Set(q.correctOrder).size!==q.options.length||q.correctOrder.some(i=>i>=q.options.length)))ctx.addIssue({code:'custom',path:['correctOrder'],message:'Ordre correct invalide.'});
  if(q.type==='numeric'&&q.correctNumber===undefined)ctx.addIssue({code:'custom',path:['correctNumber'],message:'Saisissez la réponse numérique attendue.'});
  if(q.type==='rating'&&q.ratingMax<=q.ratingMin)ctx.addIssue({code:'custom',path:['ratingMax'],message:'La valeur maximale doit dépasser la valeur minimale.'});
});
export const quizSchema=z.object({title:z.string().trim().min(3).max(160),description:z.string().trim().max(1000).default(''),topic:z.string().trim().max(100).default(''),audience:z.string().trim().max(100).default(''),language:z.enum(['fr','ar','en']).default('fr'),questions:z.array(questionSchema).min(1).max(100)});
export const draftSchema=z.object({title:z.string().max(160).default(''),description:z.string().max(1000).default(''),topic:z.string().max(100).default(''),audience:z.string().max(100).default(''),language:z.enum(['fr','ar','en']).default('fr'),questions:z.array(z.unknown()).max(100).default([])}).refine(value=>JSON.stringify(value).length<100000,{message:'Brouillon trop volumineux.'});
export const answerSchema=z.object({optionIndex:z.number().int().optional(),selections:z.array(z.number().int()).max(6).optional(),text:z.string().max(2000).optional(),value:z.number().finite().optional(),order:z.array(z.number().int()).max(8).optional()});
export type Question=z.infer<typeof questionSchema>;
export type QuizInput=z.infer<typeof quizSchema>;
export type AnswerInput=z.infer<typeof answerSchema>;
