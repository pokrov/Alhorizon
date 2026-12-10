'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import Image from 'next/image';
import {ArrowRight,CheckCircle2} from 'lucide-react';
import {liveRequest,LiveRequestError} from '@/lib/live-client';

export function LiveJoin({code=''}:{code?:string}){
  const router=useRouter();
  const [joinCode,setCode]=useState(code.toUpperCase()),[name,setName]=useState('');
  const [errors,setErrors]=useState<Record<string,string>>({}),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const codeRef=useRef<HTMLInputElement>(null),nameRef=useRef<HTMLInputElement>(null);
  async function join(event:React.FormEvent){
    event.preventDefault();if(busy)return;setMessage('');
    const fields:Record<string,string>={};const normalized=joinCode.trim().toUpperCase();
    if(!/^[A-Z0-9]{6}$/.test(normalized))fields.code='Saisissez le code à 6 caractères affiché par le formateur.';
    if(name.trim().length<2||name.trim().length>40)fields.name='Saisissez un nom de 2 à 40 caractères.';
    if(Object.keys(fields).length){setErrors(fields);(fields.code?codeRef:nameRef).current?.focus();return}
    setErrors({});setBusy(true);
    try{const result=await liveRequest<{sessionId:string}>('/api/live/join',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:normalized,name:name.trim()})});router.push(`/live/play/${result.sessionId}`)}
    catch(error){if(error instanceof LiveRequestError&&Object.keys(error.fields).length){setErrors(error.fields);(error.fields.code?codeRef:nameRef).current?.focus()}else setMessage((error as Error).message)}
    finally{setBusy(false)}
  }
  return <section className="live-join-page"><div className="container live-join-grid"><div className="live-join-intro"><p className="eyebrow text-champagne">Alhorizon Live</p><h1>Votre séance commence ici.</h1><p>Rejoignez la formation en quelques secondes. Aucun compte ni installation nécessaires.</p><div className="live-join-benefits"><span><CheckCircle2 size={19}/> Répondez depuis votre téléphone</span><span><CheckCircle2 size={19}/> Suivez les résultats en direct</span></div><Image src="/ai-horizon-logo.png" alt="AI Horizon" width={220} height={70} className="bg-white p-3 w-44 h-auto mt-12"/></div><div className="live-join-card"><div className="live-join-step">01 / REJOINDRE</div><h2>Entrez dans la salle</h2><p className="text-slate mt-2">Le code figure sur l’écran du formateur. Choisissez le nom qui apparaîtra pendant la séance.</p><form className="space-y-6 mt-8" onSubmit={join} noValidate><label className="block"><span className="label">Code de séance</span><input ref={codeRef} className={`field live-code-input ${errors.code?'live-invalid':''}`} inputMode="text" autoCapitalize="characters" autoComplete="off" maxLength={6} value={joinCode} onChange={e=>{setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''));setErrors(v=>({...v,code:''}))}} aria-invalid={Boolean(errors.code)} aria-describedby={errors.code?'live-code-error':undefined} placeholder="ABC123"/><span className="live-helper">6 lettres ou chiffres</span>{errors.code&&<span id="live-code-error" className="live-field-error" role="alert">{errors.code}</span>}</label><label className="block"><span className="label">Votre nom affiché</span><input ref={nameRef} className={`field ${errors.name?'live-invalid':''}`} autoComplete="nickname" maxLength={40} value={name} onChange={e=>{setName(e.target.value);setErrors(v=>({...v,name:''}))}} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name?'live-name-error':undefined} placeholder="Ex. Salma"/>{errors.name&&<span id="live-name-error" className="live-field-error" role="alert">{errors.name}</span>}</label><button className="btn btn-primary w-full" disabled={busy}>{busy?'Connexion en cours…':<>Rejoindre la séance <ArrowRight size={19}/></>}</button>{message&&<p className="live-error" role="alert">{message}</p>}</form></div></div></section>
}
