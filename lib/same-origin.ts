import type {NextRequest} from 'next/server';
export function sameOrigin(req:NextRequest){
  const origin=req.headers.get('origin');if(!origin)return true;
  try{const parsed=new URL(origin);const host=req.headers.get('host')||req.nextUrl.host;return (parsed.protocol==='http:'||parsed.protocol==='https:')&&parsed.host.toLowerCase()===host.toLowerCase()}catch{return false}
}
