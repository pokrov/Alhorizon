import Link from 'next/link';
export const metadata={title:'Live'};
export default function Page(){return <section className="container py-24"><p className="eyebrow text-blue">AI Horizon</p><h1 className="h2 mt-4">Alhorizon Live</h1><p className="text-xl text-slate max-w-2xl mt-6">Des formations plus participatives, avec des questions et des résultats en direct.</p><div className="flex flex-wrap gap-4 mt-10"><Link className="btn btn-primary" href="/live/join">Rejoindre une séance</Link><Link className="btn btn-outline" href="/dashboard/live">Espace formateur</Link></div></section>}
