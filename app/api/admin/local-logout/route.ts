import {NextResponse} from 'next/server';import {cookieName} from '@/lib/local-auth';
export async function POST(){const res=NextResponse.json({ok:true});res.cookies.set(cookieName,'',{httpOnly:true,sameSite:'strict',path:'/',maxAge:0});return res}
