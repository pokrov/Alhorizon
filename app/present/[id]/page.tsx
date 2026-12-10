import {redirect} from 'next/navigation';
import {currentLocalAdmin} from '@/lib/local-auth';
import {admin} from '@/lib/server';
import {ClassroomProjector} from '@/components/ClassroomProjector';
export const dynamic='force-dynamic';
export const metadata={title:'Présentation Alhorizon',robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{id:string}>}){if(!await currentLocalAdmin()&&!await admin())redirect('/admin/login?next=/admin/live');return <ClassroomProjector id={(await params).id}/>}
