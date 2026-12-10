import {redirect} from 'next/navigation';
import {currentLocalAdmin} from '@/lib/local-auth';
import {admin} from '@/lib/server';
import {ClassroomRoom} from '@/components/Classroom';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{id:string}>}){if(!await currentLocalAdmin()&&!await admin())redirect('/admin/login?next=/admin/live');return <ClassroomRoom id={(await params).id} admin/>}
