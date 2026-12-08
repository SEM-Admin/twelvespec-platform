'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {ShieldCheck,ArrowRight,Loader2} from 'lucide-react';
import {api} from './api';

type Invitation={email:string;name:string;storeTitle:string;expiresAt:string;sessionState:'NONE'|'MATCH'|'DIFFERENT'};
type Accepted={accepted:boolean;signInRequired:boolean;workspaceId:string;storePath:string};
export default function JoinStore(){
 const initialToken=useRef<string|null>(null);
 const [token,setToken]=useState(''),[invitation,setInvitation]=useState<Invitation|null>(null),[loading,setLoading]=useState(true),[mode,setMode]=useState<'create'|'existing'>('create'),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const value=initialToken.current??new URLSearchParams(window.location.hash.slice(1)).get('invitation')??'';initialToken.current=value;
  // Keep this single-use secret in memory, outside referrers, history and storage.
  window.history.replaceState(null,'',window.location.pathname);setToken(value);
  if(!/^[A-Za-z0-9_-]{43}$/.test(value)){setError('Open the complete invitation link your administrator shared with you.');setLoading(false);return;}
  let active=true;void api<Invitation>('/api/company-invitations/accept',{method:'POST',body:JSON.stringify({action:'inspect',token:value})}).then(result=>{if(active)setInvitation(result);}).catch(()=>{if(active)setError('This invitation is unavailable or expired. Ask your administrator for a new link.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};
 },[]);
 async function submit(e:React.FormEvent){
  e.preventDefault();if(!invitation)return;setBusy(true);setError('');
  try{
   if(invitation.sessionState!=='MATCH'&&mode==='create'&&password!==confirmation)throw Error('Your passwords must match.');
   if(invitation.sessionState!=='MATCH'&&mode==='existing')await api('/api/auth/sign-in/email',{method:'POST',body:JSON.stringify({email:invitation.email,password})});
   const result=await api<Accepted>('/api/company-invitations/accept',{method:'POST',body:JSON.stringify({action:'accept',token,...(invitation.sessionState!=='MATCH'&&mode==='create'?{password}:{})})});
   if(result.signInRequired)await api('/api/auth/sign-in/email',{method:'POST',body:JSON.stringify({email:invitation.email,password})});
   try{localStorage.setItem('ts.workspace',result.workspaceId);}catch{}
   setPassword('');setConfirmation('');window.location.assign(result.storePath);
  }catch(e){const message=e instanceof Error?e.message:'Your invitation could not be accepted.';
   if(/invitation sign in required/.test(message)){setMode('existing');setError('You already have an account. Sign in with your existing password to accept this invitation.');}
   else if(/invitation unavailable/.test(message))setError('This invitation has expired, was replaced, or has already been used. Sign in to your store, or ask for a new invitation.');
   else setError(message);
  }finally{setBusy(false);}
 }
 async function signOut(){setBusy(true);try{await api('/api/auth/sign-out',{method:'POST',body:'{}'});try{localStorage.removeItem('ts.workspace');}catch{}setInvitation(current=>current?{...current,sessionState:'NONE'}:current);setPassword('');setConfirmation('');setError('');}catch{setError('Sign out failed. Please retry.');}finally{setBusy(false);}}
 return <div className="shop-app"><header className="container join-header"><Link href="/" className="wordmark">twelve<span>spec</span></Link></header><main className="container join-main"><section className="account-card join-card" aria-labelledby="join-title"><ShieldCheck size={30}/><span className="eyebrow">PRIVATE COMPANY ACCESS</span><h1 id="join-title">{invitation?`Join ${invitation.storeTitle}`:'Your company invitation'}</h1>
  {loading?<p role="status">Checking your invitation…</p>:invitation?<><p>Welcome, {invitation.name}. This invitation is for <strong>{invitation.email}</strong>.</p>
   {invitation.sessionState==='DIFFERENT'?<><p>You’re signed in to a different account. Sign out here to continue with the invited email.</p><button className="button secondary" disabled={busy} onClick={()=>void signOut()}>Sign out of this account</button></>:<form onSubmit={e=>void submit(e)}>
    {invitation.sessionState==='MATCH'?<p>Continue using your signed-in account.</p>:<><div className="join-modes" role="group" aria-label="Account access"><button type="button" aria-pressed={mode==='create'} className="button secondary" disabled={busy} onClick={()=>{setMode('create');setError('');}}>Set up my account</button><button type="button" aria-pressed={mode==='existing'} className="button secondary" disabled={busy} onClick={()=>{setMode('existing');setError('');}}>I already have an account</button></div><label>{mode==='create'?'Create password':'Your existing password'}<input type="password" required minLength={mode==='create'?12:undefined} maxLength={128} autoComplete={mode==='create'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>{mode==='create'&&<><label>Confirm password<input type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><p>Use at least 12 characters. Keep your password private.</p></>}</>}
    <button className="button primary" disabled={busy}>{busy?<><Loader2 className="spin" size={18}/>Opening your store…</>:<>Accept invitation <ArrowRight size={17}/></>}</button>
   </form>}<p className="join-note">Your invitation expires {new Date(invitation.expiresAt).toLocaleString()}. Company membership is required whenever you view or order from a private store.</p></>:null}
   {error&&<p className="field-error" role="alert">{error}</p>}<p><Link href="/stores">Already joined? Sign in to your company store</Link></p>
 </section></main></div>;
}
