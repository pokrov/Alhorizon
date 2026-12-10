'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {createBrowserClient} from '@supabase/ssr';
export default function AdminLogin({destination,passwordMode=false}:{destination:string;passwordMode?:boolean}){
  const router=useRouter(),supabase=!passwordMode&&Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('');
    if(supabase){const db=createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);const {error}=await db.auth.signInWithPassword({email:username,password});if(error)setError('Connexion impossible. Vérifiez vos identifiants.');else{router.push(destination);router.refresh()}}
    else{try{const res=await fetch('/api/admin/local-login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username,password})});if(!res.ok){setError('Connexion impossible. Vérifiez vos identifiants.')}else{router.push(destination);router.refresh()}}catch{setError('Connexion impossible. Réessayez.')}}
    setBusy(false);
  }
  return <section className="section"><div className="container max-w-md"><p className="eyebrow text-blue mb-5">Accès privé</p><h1 className="h2 mb-6">{destination.startsWith('/dashboard/live')?'Espace formateur':'Administration'}</h1><p className="text-slate mb-8">{destination.startsWith('/dashboard/live')?'Connectez-vous avec votre compte administrateur AI Horizon pour accéder à Alhorizon Live.':'Connectez-vous pour consulter les demandes reçues.'}</p><form onSubmit={submit} className="space-y-5 bg-white p-7"><label className="block"><span className="label">{supabase?'Email':'Identifiant'}</span><input type={supabase?'email':'text'} autoComplete="username" className="field" required value={username} onChange={e=>setUsername(e.target.value)}/></label><label className="block"><span className="label">Mot de passe</span><input type="password" autoComplete="current-password" className="field" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="btn btn-primary" type="submit" disabled={busy}>{busy?'Connexion…':'Se connecter'}</button>{error&&<p role="alert" className="text-red-700">{error}</p>}</form></div></section>;
}
