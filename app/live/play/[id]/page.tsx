import {LiveRoom} from '@/components/LiveClient';
export default async function Page({params}:{params:Promise<{id:string}>}){return <LiveRoom id={(await params).id} mode="participant"/>}
