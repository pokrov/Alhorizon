import {NextRequest,NextResponse} from 'next/server';
import {currentLocalAdmin} from '@/lib/local-auth';
import {updateLocalLead} from '@/lib/local-database';
import {z} from 'zod';
export const runtime='nodejs';
export async function PATCH(req:NextRequest){
  if(!await currentLocalAdmin())return NextResponse.json({error:'Accès interdit.'},{status:403});
  const origin=req.headers.get('origin');if(origin&&origin!==req.nextUrl.origin)return NextResponse.json({error:'Origine non autorisée.'},{status:403});
  let body;try{body=await req.json()}catch{return NextResponse.json({error:'Données invalides.'},{status:400})}
  const parsed=z.object({id:z.uuid(),status:z.string(),note:z.string().max(3000)}).safeParse(body);
  if(!parsed.success)return NextResponse.json({error:'Données invalides.'},{status:400});
  try{return updateLocalLead(parsed.data.id,parsed.data.status,parsed.data.note)?NextResponse.json({ok:true}):NextResponse.json({error:'Demande introuvable.'},{status:404})}catch{return NextResponse.json({error:'Modification impossible.'},{status:400})}
}
