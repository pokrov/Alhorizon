import type {Metadata} from 'next';import './globals.css';import {Header,Footer} from '@/components/SiteShell';
const base=process.env.NEXT_PUBLIC_SITE_URL||'http://localhost:3000';
export const metadata:Metadata={metadataBase:new URL(base),title:{default:'AI Horizon | Formation intelligence artificielle à Oujda',template:'%s | AI Horizon'},description:'Formations pratiques en intelligence artificielle à Oujda pour professionnels, administrations, entreprises et particuliers.',openGraph:{type:'website',locale:'fr_MA',siteName:'AI Horizon'},alternates:{canonical:'/'},icons:{icon:'/favicon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="fr" dir="ltr"><body><Header/><main id="contenu">{children}</main><Footer/></body></html>}
