import Link from 'next/link';
import {admin,configured,service} from '@/lib/server';
import {localDatabaseEnabled,localDashboard} from '@/lib/local-database';
import {currentLocalAdmin} from '@/lib/local-auth';import {netlifyStorageEnabled,netlifyDashboard} from '@/lib/netlify-storage';
import AdminPanel from '@/components/AdminPanel';
import LocalAdminPanel from '@/components/LocalAdminPanel';
export const dynamic='force-dynamic';
export const metadata={title:'Administration',robots:{index:false,follow:false}};
export default async function Page(){
  if(!configured){
    if(!localDatabaseEnabled&&!netlifyStorageEnabled)return <section className="section"><div className="container"><h1 className="h2">Administration</h1><p className="mt-6 text-slate">Configurez la base locale ou Supabase pour activer le tableau de bord.</p></div></section>;
    if(!await currentLocalAdmin())return <section className="section"><div className="container"><h1 className="h2">Accès administrateur</h1><p className="mt-6 mb-8 text-slate">Authentification requise.</p><Link className="btn btn-primary" href="/admin/login">Se connecter</Link></div></section>;
    const data=netlifyStorageEnabled?await netlifyDashboard():localDashboard();return <LocalAdminPanel storageLabel={netlifyStorageEnabled?'Netlify Blobs':'SQLite de cet ordinateur'} initialLeads={data.leads as Parameters<typeof LocalAdminPanel>[0]['initialLeads']} diagnostics={data.diagnostics as Parameters<typeof LocalAdminPanel>[0]['diagnostics']} counts={data.counts}/>;
  }
  const auth=await admin();if(!auth)return <section className="section"><div className="container"><h1 className="h2">Accès administrateur</h1><p className="mt-6 mb-8 text-slate">Authentification requise.</p><Link className="btn btn-primary" href="/admin/login">Se connecter</Link></div></section>;
  const db=service();const tables=['leads','diagnostic_responses','registrations','corporate_inquiries','courses','training_sessions'] as const;
  const results=await Promise.all(tables.map(t=>db.from(t).select('*',{count:'exact',head:true})));
  const {data:leads}=await db.from('leads').select('*').order('created_at',{ascending:false}).limit(100);
  const {data:diagnostics}=await db.from('diagnostic_responses').select('*').order('created_at',{ascending:false}).limit(100);
  const {data:registrations}=await db.from('registrations').select('*').order('created_at',{ascending:false}).limit(100);
  const {data:courseRows}=await db.from('courses').select('*').order('created_at',{ascending:false});
  const {data:sessions}=await db.from('training_sessions').select('*').order('starts_at',{ascending:true});
  const {data:settings}=await db.from('site_settings').select('*');
  return <AdminPanel counts={Object.fromEntries(tables.map((t,i)=>[t,results[i].count||0]))} leads={leads||[]} diagnostics={diagnostics||[]} registrations={registrations||[]} courses={courseRows||[]} sessions={sessions||[]} settings={settings||[]}/>;
}
