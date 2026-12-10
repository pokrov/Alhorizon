import {createClient as supa} from '@supabase/supabase-js';import {createServerClient} from '@supabase/ssr';import {cookies} from 'next/headers';
export const configured=Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY&&process.env.SUPABASE_SERVICE_ROLE_KEY);
export function service(){if(!configured)throw new Error('Supabase non configuré');return supa(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false}})}
export async function admin(){if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)return null;const jar=await cookies();const client=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{cookies:{getAll(){return jar.getAll()},setAll(items){try{items.forEach(({name,value,options})=>jar.set(name,value,options))}catch{}}}});const {data:{user}}=await client.auth.getUser();if(!user)return null;const {data}=await client.from('admin_profiles').select('id,role').eq('id',user.id).single();return data?{user,client,profile:data}:null}
export function responseError(e:unknown){return e instanceof Error?e.message:'Erreur inattendue'}

export async function liveTrainer(){
  if(!configured)return null;
  const {currentLocalAdmin}=await import('./local-auth');
  if(await currentLocalAdmin()){const {data,error}=await service().from('admin_profiles').select('id').limit(2);if(error||data?.length!==1)return null;return {id:data[0].id as string,isAdmin:true,organizationIds:[] as string[]}}
  const jar=await cookies();
  const client=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{cookies:{getAll(){return jar.getAll()},setAll(items){try{items.forEach(({name,value,options})=>jar.set(name,value,options))}catch{}}}});
  const {data:{user}}=await client.auth.getUser();if(!user)return null;
  const {data}=await client.from('admin_profiles').select('id').eq('id',user.id).maybeSingle();
  return data?{id:user.id,isAdmin:true,organizationIds:[] as string[]}:null;
}
