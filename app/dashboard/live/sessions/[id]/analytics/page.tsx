import {redirect} from 'next/navigation';
import {currentLocalAdmin} from '@/lib/local-auth';
import {remoteLive} from '@/lib/live-store';
import {liveTrainer} from '@/lib/server';
import {LiveAnalytics} from '@/components/LiveAnalytics';
export const dynamic='force-dynamic';
export const metadata={title:'Analyse de séance · Alhorizon Live',robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;if(!(remoteLive?await liveTrainer():await currentLocalAdmin()))redirect('/admin/login?next='+encodeURIComponent('/dashboard/live/sessions/'+id));return <LiveAnalytics id={id}/>}
