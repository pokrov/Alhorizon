import {redirect} from 'next/navigation';
import {currentLocalAdmin} from '@/lib/local-auth';
import {liveAvailable,remoteLive} from '@/lib/live-store';
import {liveTrainer} from '@/lib/server';
import {LiveDashboard} from '@/components/LiveDashboard';
export const dynamic='force-dynamic';
export const metadata={title:'Live · Espace formateur',robots:{index:false,follow:false}};
export default async function Page(){if(!liveAvailable)return <section className="container py-20"><h1 className="h2">Alhorizon Live</h1><p className="mt-5">Activez AI_HORIZON_LOCAL_DATABASE=1 pour utiliser ce premier environnement de formation.</p></section>;if(!(remoteLive?await liveTrainer():await currentLocalAdmin()))redirect('/admin/login?next=/dashboard/live');return <LiveDashboard aiEnabled={Boolean(process.env.OPENAI_API_KEY&&process.env.ALHORIZON_AI_MODEL)}/>}
