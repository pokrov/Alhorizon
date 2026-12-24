import {passwordAdminEnabled} from '@/lib/local-auth';
import AdminLogin from '@/components/AdminLogin';
export default async function Page({searchParams}:{searchParams:Promise<{next?:string}>}){
  const requested=(await searchParams).next;
  const destination=requested==='/admin/live'||requested==='/dashboard/live'||/^\/(?:admin|dashboard)\/live\/sessions\/[0-9a-f-]{36}$/.test(requested||'')?requested!:'/admin';
  return <AdminLogin destination={destination} passwordMode={passwordAdminEnabled}/>;
}
