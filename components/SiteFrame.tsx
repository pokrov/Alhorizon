'use client';
import {ClassroomFrame} from './ClassroomFrame';
import {usePathname} from 'next/navigation';
import {Header,Footer,WhatsAppButton} from './SiteShell';
export function SiteFrame({children}:{children:React.ReactNode}){const path=usePathname();const privateArea=/^\/(class|present|live|dashboard\/live|admin\/live)(\/|$)/.test(path);if(path.startsWith('/admin/live'))return <ClassroomFrame>{children}</ClassroomFrame>;return privateArea?<main id="contenu" className="classroom-participant min-h-screen">{children}</main>:<><Header/><main id="contenu">{children}</main><Footer/><WhatsAppButton/></>}
