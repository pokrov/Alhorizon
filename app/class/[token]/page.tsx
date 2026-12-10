import {ClassroomJoin} from '@/components/Classroom';
export const metadata={title:'Classe Alhorizon',robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{token:string}>}){return <ClassroomJoin token={(await params).token}/>}
