import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {cookieName,makeLocalSession,verifyLocalAdmin} from '@/lib/local-auth';
import {passwordAdminEnabled} from '@/lib/local-auth';
export const runtime='nodejs';
export async function POST(req:NextRequest){
  if(!passwordAdminEnabled)return NextResponse.json({error:'Connexion locale désactivée.'},{status:404});
  const origin=req.headers.get('origin');if(origin&&origin!==req.nextUrl.origin)return NextResponse.json({error:'Origine non autorisée.'},{status:403});
  let body;try{body=await req.json()}catch{return NextResponse.json({error:'Données invalides.'},{status:400})}
  const parsed=z.object({username:z.string().min(1).max(100),password:z.string().min(1).max(200)}).safeParse(body);
  if(!parsed.success)return NextResponse.json({error:'Identifiants invalides.'},{status:400});
  let valid=false;try{valid=await verifyLocalAdmin(parsed.data.username,parsed.data.password)}catch{return NextResponse.json({error:'Service de connexion temporairement indisponible.'},{status:503})}if(!valid)return NextResponse.json({error:'Identifiants invalides ou accès temporairement bloqué.'},{status:401});
  const res=NextResponse.json({ok:true});
  res.cookies.set(cookieName,makeLocalSession(parsed.data.username),{httpOnly:true,sameSite:'strict',secure:req.nextUrl.protocol==='https:',path:'/',maxAge:8*60*60});
  return res;
}
