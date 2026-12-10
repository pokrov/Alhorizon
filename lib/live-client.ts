export class LiveRequestError extends Error{
  constructor(message:string,public code:string,public fields:Record<string,string>={}){super(message)}
}
export async function liveRequest<T>(url:string,options?:RequestInit):Promise<T>{
  let response:Response;
  try{response=await fetch(url,{cache:'no-store',...options})}catch{throw new LiveRequestError('Connexion interrompue. Vérifiez votre réseau et réessayez.','NETWORK_ERROR')}
  let body:unknown;
  try{body=await response.json()}catch{throw new LiveRequestError('Le service ne répond pas correctement. Réessayez.','SERVER_ERROR')}
  if(!response.ok){const data=body as {error?:{code?:string;message?:string;fields?:Record<string,string>}};throw new LiveRequestError(data?.error?.message||'Une erreur est survenue. Réessayez. ',data?.error?.code||'SERVER_ERROR',data?.error?.fields||{})}
  return body as T;
}
