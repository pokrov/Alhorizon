import 'server-only';
import {createHmac,scryptSync,timingSafeEqual} from 'node:crypto';
import {cookies} from 'next/headers';
import {localDb,localDatabaseEnabled} from './local-database';

const cookieName='ai_horizon_local_admin';
const secret=()=>process.env.AI_HORIZON_LOCAL_SESSION_SECRET||'';
export function verifyLocalAdmin(username:string,password:string){
  if(!localDatabaseEnabled||!secret()||username.length>100||password.length>200)return false;
  const db=localDb();
  const attempt=db.prepare('select attempts,locked_until from local_login_attempts where username=?').get(username) as {attempts:number;locked_until:string|null}|undefined;
  if(attempt?.locked_until&&Date.parse(attempt.locked_until)>Date.now())return false;
  const admin=db.prepare('select password_hash,password_salt from local_admins where username=?').get(username) as {password_hash:string;password_salt:string}|undefined;
  const salt=admin?.password_salt||'00000000000000000000000000000000';
  const expected=Buffer.from(admin?.password_hash||'0'.repeat(128),'hex');
  const actual=scryptSync(password,salt,64);
  const valid=Boolean(admin)&&expected.length===actual.length&&timingSafeEqual(expected,actual);
  if(valid){db.prepare('delete from local_login_attempts where username=?').run(username);return true}
  const attempts=(attempt?.attempts||0)+1;
  const locked=attempts>=5?new Date(Date.now()+15*60*1000).toISOString():null;
  db.prepare('insert into local_login_attempts(username,attempts,locked_until) values(?,?,?) on conflict(username) do update set attempts=excluded.attempts,locked_until=excluded.locked_until').run(username,locked?0:attempts,locked);
  return false;
}
export function makeLocalSession(username:string){
  if(secret().length<32)throw new Error('Secret de session manquant');
  const payload=Buffer.from(JSON.stringify({u:username,exp:Date.now()+8*60*60*1000})).toString('base64url');
  const mac=createHmac('sha256',secret()).update(payload).digest('base64url');
  return `${payload}.${mac}`;
}
export function validateLocalSession(value:string|undefined){
  if(!localDatabaseEnabled||!secret()||!value)return null;
  const [payload,mac,...extra]=value.split('.');if(!payload||!mac||extra.length)return null;
  const expected=createHmac('sha256',secret()).update(payload).digest();
  let received:Buffer;try{received=Buffer.from(mac,'base64url')}catch{return null}
  if(received.length!==expected.length||!timingSafeEqual(received,expected))return null;
  try{const data=JSON.parse(Buffer.from(payload,'base64url').toString('utf8')) as {u:string;exp:number};if(typeof data.u!=='string'||data.exp<Date.now())return null;const row=localDb().prepare('select username from local_admins where username=?').get(data.u);return row?data.u:null}catch{return null}
}
export async function currentLocalAdmin(){return validateLocalSession((await cookies()).get(cookieName)?.value)}
export {cookieName};
