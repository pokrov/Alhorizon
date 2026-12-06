'use client';
import Link from 'next/link';
import Image from 'next/image';
import {useState} from 'react';
import {Menu,X,ArrowUpRight,Mail,MessageCircle} from 'lucide-react';
import {site} from '@/lib/data';

const links=[['Accueil','/'],['Formations','/formations'],['Entreprises','/entreprises'],['Secteur public','/secteur-public'],['Accompagnement','/accompagnement'],['À propos','/a-propos'],['Contact','/contact']];

export function Header(){
  const [open,setOpen]=useState(false);
  return <header className="sticky top-0 z-50 bg-ivory/95 backdrop-blur border-b border-navy/10">
    <div className="bg-navy text-white">
      <div className="container flex flex-wrap items-center justify-center sm:justify-between gap-x-6 gap-y-1 py-2 text-sm">
        <a className="inline-flex items-center gap-2 font-semibold hover:text-champagne" href={`tel:${site.phoneE164}`} aria-label={`Appeler AI Horizon au ${site.phoneDisplay}`}><span aria-hidden="true">📞</span> Appelez-nous : {site.phoneDisplay}</a>
        <a className="inline-flex items-center gap-2 hover:text-champagne" href={`mailto:${site.email}`}><Mail size={15} aria-hidden="true"/> {site.email}</a>
      </div>
    </div>
    <div className="container flex h-20 items-center justify-between gap-4">
      <Link href="/" aria-label="AI Horizon, accueil" className="shrink-0"><Image src="/ai-horizon-logo.png" width={205} height={64} alt="AI Horizon — Formation & Accompagnement" priority className="w-36 sm:w-44 xl:w-[205px] h-auto"/></Link>
      <nav aria-label="Navigation principale" className="hidden xl:flex items-center gap-5 text-sm font-semibold">{links.map(([label,url])=><Link key={url} href={url} className="hover:text-blue">{label}</Link>)}</nav>
      <Link href="/diagnostic" className="btn btn-primary header-cta text-sm">Découvrir mon parcours <ArrowUpRight size={17}/></Link>
      <button className="xl:hidden p-2" aria-label={open?'Fermer le menu':'Ouvrir le menu'} aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
    </div>
    {open&&<nav aria-label="Navigation mobile" className="xl:hidden bg-ivory border-t border-navy/10 px-5 pb-6 flex flex-col">{links.map(([label,url])=><Link onClick={()=>setOpen(false)} className="py-3 border-b border-navy/10" key={url} href={url}>{label}</Link>)}<Link onClick={()=>setOpen(false)} className="btn btn-primary mt-4" href="/diagnostic">Découvrir mon parcours</Link></nav>}
  </header>
}

export function WhatsAppButton(){return <a className="whatsapp-float" href={site.whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label={`Écrire à AI Horizon sur WhatsApp au ${site.phoneDisplay}`}><MessageCircle size={24} aria-hidden="true"/><span>WhatsApp</span></a>}

export function Footer(){return <footer className="bg-navy text-white pt-20 pb-8"><div className="container"><div className="grid md:grid-cols-3 gap-12 pb-16"><div><Link href="/" aria-label="AI Horizon, accueil" className="inline-block bg-ivory p-3"><Image src="/ai-horizon-logo.png" alt="AI Horizon — Formation & Accompagnement" width={240} height={75} className="w-60 h-auto"/></Link><p className="mt-6 text-white/70 max-w-xs">L’intelligence artificielle à votre portée.<br/>Oujda, Maroc.</p></div><div><p className="eyebrow text-champagne mb-5">Explorer</p><div className="grid grid-cols-2 gap-3 text-sm">{[...links.slice(1),['Diagnostic','/diagnostic'],['Ressources','/ressources'],['Préinscription','/inscription']].map(([label,url])=><Link className="hover:text-champagne" key={url} href={url}>{label}</Link>)}</div></div><div><p className="eyebrow text-champagne mb-5">Restons en contact</p><div className="flex flex-col gap-3"><a className="font-semibold hover:text-champagne" href={`tel:${site.phoneE164}`}>📞 {site.phoneDisplay}</a><a className="break-all hover:text-champagne" href={`mailto:${site.email}`}>{site.email}</a><a className="underline underline-offset-4 hover:text-champagne" href={site.whatsappUrl} target="_blank" rel="noopener noreferrer">Écrire sur WhatsApp</a></div><p className="text-sm text-white/60 mt-5">Formations en présentiel et accompagnement personnalisé à Oujda.</p></div></div><div className="border-t border-white/20 pt-6 flex flex-col md:flex-row justify-between gap-4 text-sm text-white/60"><span>© {new Date().getFullYear()} AI Horizon</span><div className="flex gap-6"><Link href="/confidentialite">Confidentialité</Link><Link href="/mentions-legales">Mentions légales</Link></div></div></div></footer>}
