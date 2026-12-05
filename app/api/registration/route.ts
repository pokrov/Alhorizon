import {NextRequest} from 'next/server';import {submit} from '@/lib/submission';export async function POST(req:NextRequest){return submit(req,'registration')}
