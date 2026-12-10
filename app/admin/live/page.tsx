import {redirect} from 'next/navigation';
import {currentLocalAdmin} from '@/lib/local-auth';
import {admin,configured} from '@/lib/server';
import {localDatabaseEnabled} from '@/lib/local-database';
import {ClassroomWorkspace} from '@/components/Classroom';
export const dynamic='force-dynamic';
export const metadata={title:'Classes privées',robots:{index:false,follow:false}};
export default async function Page(){
  if(!await currentLocalAdmin()&&!await admin())redirect('/admin/login?next=/admin/live');
  if(!configured&&!localDatabaseEnabled){
    const missing=['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY'].filter(key=>!process.env[key]);
    return <div className="container max-w-4xl py-10"><p className="eyebrow text-blue">ESPACE PRIVÉ · ADMINISTRATEUR</p><h1 className="h2 mt-4">Activer vos classes en ligne</h1><section className="live-card mt-8 space-y-5"><h2 className="text-2xl font-semibold">La connexion Supabase reste à configurer</h2><p>Le site Alhorizon est déployé. Pour enregistrer vos cours, partager vos PDF et synchroniser les participants, les classes ont besoin de leur base de données partagée.</p><p>Ajoutez les variables suivantes dans le contexte Production de Netlify :</p><ul className="list-disc pl-6 space-y-2">{missing.map(key=><li key={key}><code className="break-all">{key}</code></li>)}</ul><p>Appliquez également les migrations Supabase, vérifiez le bucket privé et le profil administrateur, puis relancez le déploiement Netlify.</p><a className="btn btn-primary" href="https://github.com/pokrov/Alhorizon/blob/main/docs/SUPABASE_CLASSROOM_SETUP.md" target="_blank" rel="noopener noreferrer">Ouvrir le guide de configuration</a><p className="text-sm text-slate">Conservez votre connexion administrateur actuelle. Aucun nouveau compte participant n’est nécessaire. Ne partagez pas la clé serveur dans le chat.</p></section></div>;
  }
  return <ClassroomWorkspace/>;
}
