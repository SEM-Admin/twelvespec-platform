import type { Data } from './types';
export async function api<T>(url:string,options?:RequestInit):Promise<T>{
 const headers=new Headers(options?.headers);if(options?.body)headers.set('Content-Type','application/json');
 let selected='';if(typeof window!=='undefined'&&url.startsWith('/api/')&&!url.startsWith('/api/auth/')){try{selected=localStorage.getItem('ts.workspace')??'';}catch{}if(selected)headers.set('x-workspace-id',selected);}
 let response=await fetch(url,{credentials:'same-origin',...options,headers,cache:'no-store'});
 if(url==='/api/session'&&response.status===403&&selected){try{localStorage.removeItem('ts.workspace');}catch{}headers.delete('x-workspace-id');response=await fetch(url,{credentials:'same-origin',...options,headers,cache:'no-store'});}
 let body:unknown;try{body=await response.json();}catch{throw new Error(`The server could not complete this request (${response.status}).`);}
 if(!response.ok){const data=body as Data;const code=String(data.error??data.code??'Request failed');throw new Error(code.replace(/_/g,' ').toLowerCase());}
 return body as T;
}
export async function platform(module:string,action:string,input:Data){const response=await api<{result:unknown}>('/api/platform',{method:'POST',body:JSON.stringify({module,action,input})});return response.result;}
