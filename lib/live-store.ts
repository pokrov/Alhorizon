import 'server-only';
import {configured} from './server';
import {localDatabaseEnabled} from './local-database';
import * as local from './live';
import * as remote from './live-supabase';
import type {TrainerIdentity} from './live-supabase';
import type {AnswerInput} from './live-schema';
export const liveAvailable=configured||localDatabaseEnabled;
export const remoteLive=configured;
export type LiveTrainer=TrainerIdentity|null;
export const liveStore={
  listQuizzes:(trainer:LiveTrainer)=>configured?remote.listQuizzes(trainer!):local.listQuizzes(),
  getQuiz:(trainer:LiveTrainer,id:string)=>configured?remote.getQuiz(trainer!,id):local.getQuiz(id),
  saveQuiz:(trainer:LiveTrainer,input:unknown)=>configured?remote.saveQuiz(trainer!,input):local.saveQuiz(input),
  saveDraft:(trainer:LiveTrainer,input:unknown,id?:string)=>configured?remote.saveDraft(trainer!,input,id):local.saveDraft(input,id),
  updateQuiz:(trainer:LiveTrainer,id:string,input:unknown)=>configured?remote.updateQuiz(trainer!,id,input):local.updateQuiz(id,input),
  duplicateQuiz:(trainer:LiveTrainer,id:string)=>configured?remote.duplicateQuiz(trainer!,id):local.duplicateQuiz(id),
  archiveQuiz:(trainer:LiveTrainer,id:string)=>configured?remote.archiveQuiz(trainer!,id):local.archiveQuiz(id),
  deleteQuiz:(trainer:LiveTrainer,id:string)=>configured?remote.deleteQuiz(trainer!,id):local.deleteQuiz(id),
  listSessions:(trainer:LiveTrainer)=>configured?remote.listSessions(trainer!):local.listSessions(),
  getSessionByCode:(code:string)=>configured?remote.getSessionByCode(code):local.getSessionByCode(code),
  createSession:(trainer:LiveTrainer,id:string)=>configured?remote.createSession(trainer!,id):local.createSession(id),
  joinSession:(code:string,name:string,token?:string)=>configured?remote.joinSession(code,name,token):local.joinSession(code,name,token),
  snapshot:(id:string,view:'trainer'|'participant'|'presenter',token?:string)=>configured?remote.snapshot(id,view,token):local.snapshot(id,view,token),
  transition:(trainer:LiveTrainer,id:string,action:string)=>configured?remote.transition(trainer!,id,action):local.transition(id,action),
  submitAnswer:(id:string,token:string,input:AnswerInput)=>configured?remote.submitAnswer(id,token,input):local.submitAnswer(id,token,input),
  sessionReport:(trainer:LiveTrainer,id:string)=>configured?remote.sessionReport(trainer!,id):local.sessionReport(id),
  requireSession:(trainer:LiveTrainer,id:string)=>configured?remote.requireSession(trainer!,id):local.getSession(id),
  verifyParticipant:(id:string,token?:string)=>configured?remote.verifyParticipant(id,token):Boolean(local.participantForToken(id,token)),
  moderateAnswer:(trainer:LiveTrainer,id:string,answerId:string,approved:boolean)=>configured?remote.moderateAnswer(trainer!,id,answerId,approved):local.moderateAnswer(id,answerId,approved),
};
