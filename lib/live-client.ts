export class LiveRequestError extends Error{
  constructor(message:string,public code:string,public fields:Record<string,string>={}){super(message)}
}
export async function liveRequest<T>(url:string,options?:RequestInit):Promise<T>{
  let response:Response;
  try{response=await fetch(url,{cache:'no-store',...options})}catch{throw new LiveRequestError('Connexion interrompue. Vérifiez votre réseau et réessayez.','NETWORK_ERROR')}
  let body:unknown;
  try{body=await response.json()}catch{
    if(response.status===413)throw new LiveRequestError('Le fichier envoyé est trop volumineux. Pour un PDF, la limite est de 3 Mo. Compressez-le puis réessayez.','PAYLOAD_TOO_LARGE');
    if(response.status===401||response.status===403)throw new LiveRequestError('Votre session a expiré ou cet accès est refusé. Reconnectez-vous à l’administration.','UNAUTHORIZED');
    if(response.status===429)throw new LiveRequestError('Trop de demandes. Patientez un instant puis réessayez.','RATE_LIMITED');
    if(response.status===502||response.status===503||response.status===504)throw new LiveRequestError('Le service est temporairement indisponible. Réessayez dans quelques instants.','UNAVAILABLE');
    throw new LiveRequestError(`Le service a renvoyé une réponse inattendue (HTTP ${response.status}). Réessayez.`,'SERVER_ERROR');
  }
  if(!response.ok){const data=body as {error?:{code?:string;message?:string;fields?:Record<string,string>}};throw new LiveRequestError(data?.error?.message||'Une erreur est survenue. Réessayez. ',data?.error?.code||'SERVER_ERROR',data?.error?.fields||{})}
  return body as T;
}
