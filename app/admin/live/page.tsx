import {redirect} from 'next/navigation';
import {currentLocalAdmin} from '@/lib/local-auth';
import {admin} from '@/lib/server';
import {ClassroomWorkspace} from '@/components/Classroom';
export const dynamic='force-dynamic';
export const metadata={title:'Classes privées',robots:{index:false,follow:false}};
export default async function Page(){if(!await currentLocalAdmin()&&!await admin())redirect('/admin/login?next=/admin/live');return <ClassroomWorkspace/>}
