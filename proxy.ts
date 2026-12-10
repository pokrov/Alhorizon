import {NextResponse,type NextRequest} from 'next/server';
export function proxy(req:NextRequest){const res=NextResponse.next();res.headers.set('X-Robots-Tag','noindex, nofollow, noarchive');res.headers.set('Referrer-Policy','no-referrer');return res}
export const config={matcher:['/admin/:path*','/class/:path*','/present/:path*','/live/:path*','/dashboard/live/:path*']};
