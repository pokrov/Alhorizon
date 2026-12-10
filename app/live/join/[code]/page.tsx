import {LiveJoin} from '@/components/LiveJoin';
export default async function Page({params}:{params:Promise<{code:string}>}){return <LiveJoin code={(await params).code}/>}
