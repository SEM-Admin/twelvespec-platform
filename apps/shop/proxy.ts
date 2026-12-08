import {NextResponse,type NextRequest} from 'next/server';
import {contactOnlyRequest} from '../../packages/server/src/commercial-release';
export function proxy(request:NextRequest){return contactOnlyRequest(request.nextUrl.pathname,request.method)??NextResponse.next();}
export const config={matcher:['/((?!_next/static).*)']};
