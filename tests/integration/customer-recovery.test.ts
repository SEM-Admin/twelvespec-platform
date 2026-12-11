import {randomUUID} from 'node:crypto';
import {beforeAll,expect,it,vi} from 'vitest';
import {hashPassword,verifyPassword} from 'better-auth/crypto';
import {actors} from '../helpers';
import {create,pool,transaction,update,type Actor} from '../../packages/kernel/src';
import {getAuth} from '../../packages/server/src/auth';
import {createCompanyInvitation,acceptCompanyInvitation} from '../../packages/server/src/company-invitations';
import {issueCustomerRecovery,listCustomerRecoveries,revokeCustomerRecovery,inspectCustomerRecovery,completeCustomerRecovery,customerRecoveryCompletePOST} from '../../packages/server/src/customer-recovery';
let owner:Actor,otherOwner:Actor;
beforeAll(async()=>({owner,otherOwner}=await actors()));
const operatorPassword='Synthetic-Operator-Reauthentication-2026!',oldPassword='Synthetic-Buyer-Old-Password-2026!',newPassword='Synthetic-Buyer-New-Password-2026!';
const secret=(url:string)=>new URLSearchParams(new URL(url).hash.slice(1)).get('recovery')!;
async function fixture(){
 const id=randomUUID(),email=id+'@recovery.example.test';
 await pool().query('insert into public."user"(id,email,name)values($1,$2,$3)',[id,id+'@operator.example.test','SYNTHETIC recovery operator']);
 await pool().query('insert into public.memberships(user_id,tenant_id,workspace_id,role)values($1,$2,$3,\'store_admin\')',[id,owner.tenantId,owner.workspaceId]);
 await pool().query('insert into public."account"(id,"accountId","providerId","userId",password)values($1,$2,\'credential\',$2,$3)',[randomUUID(),id,await hashPassword(operatorPassword)]);
 const operator={...owner,userId:id,role:'store_admin'} as Actor;
 const store=await transaction(owner,tx=>create(tx,owner,'stores',{title:'SYNTHETIC recovery team',status:'ACTIVE',data:{slug:'recovery-'+randomUUID(),visibility:'PRIVATE',synthetic:true}}));
 const invitation=await createCompanyInvitation(operator,{storeId:store.id,email,name:'SYNTHETIC recovery buyer'}),token=new URLSearchParams(new URL(invitation.invitationUrl).hash.slice(1)).get('invitation')!;
 await acceptCompanyInvitation({token,password:oldPassword});
 const user=(await pool().query('select id,email from public."user" where email=$1',[email])).rows[0];
 const input={storeId:store.id,email,operatorPassword,identityConfirmed:true,verificationMethod:'REGISTERED_EMAIL_CONFIRMED',verificationReference:'SYNTHETIC support case 001'};
 return {operator,store,email,user,input,issue:()=>issueCustomerRecovery(operator,input)};
}
it('recovers a real native password, revokes all existing sessions, preserves permissions and permits one use only',async()=>{
 const f=await fixture();const login=await getAuth().api.signInEmail({body:{email:f.email,password:oldPassword},asResponse:true});expect(login.status).toBe(200);
 const cookie=login.headers.get('set-cookie')!.split(';')[0];expect(await getAuth().api.getSession({headers:new Headers({cookie})})).not.toBeNull();
 const before=(await pool().query('select * from public.memberships where user_id=$1',[f.user.id])).rows,issued=await f.issue(),token=secret(issued.recoveryUrl);
 expect(issued.emailSent).toBe(false);expect(new URL(issued.recoveryUrl).pathname).toBe('/recover');expect(new URL(issued.recoveryUrl).search).toBe('');
 expect((await inspectCustomerRecovery(token)).email).toBe(f.email);
 expect(await completeCustomerRecovery({token,password:newPassword})).toMatchObject({recovered:true,sessionsRevoked:true,signInRequired:true});
 expect(await getAuth().api.getSession({headers:new Headers({cookie})})).toBeNull();expect((await pool().query('select id from public."session" where "userId"=$1',[f.user.id])).rowCount).toBe(0);
 expect((await getAuth().api.signInEmail({body:{email:f.email,password:oldPassword},asResponse:true})).status).toBe(401);
 expect((await getAuth().api.signInEmail({body:{email:f.email,password:newPassword},asResponse:true})).status).toBe(200);
 expect((await pool().query('select * from public.memberships where user_id=$1',[f.user.id])).rows).toEqual(before);
 await expect(completeCustomerRecovery({token,password:oldPassword})).rejects.toThrow('RECOVERY_UNAVAILABLE');
});
it('never stores or lists the bearer secret, and audits the identity check without password or credential hashes',async()=>{
 const f=await fixture(),r=await f.issue(),token=secret(r.recoveryUrl),saved=(await pool().query('select * from public.verification where id=$1',[r.id])).rows[0];
 expect(JSON.stringify(saved)).not.toContain(token);expect(JSON.stringify(saved)).not.toContain(operatorPassword);expect(JSON.stringify(saved)).not.toContain(oldPassword);
 expect(new Date(saved.expiresAt).getTime()-Date.now()).toBeLessThanOrEqual(15*60000);expect(new Date(saved.expiresAt).getTime()-Date.now()).toBeGreaterThan(14*60000);
 const list=await listCustomerRecoveries(f.operator);expect(list.recoveries.map(r=>r.id)).toContain(r.id);expect(JSON.stringify(list)).not.toMatch(/recoveryUrl|credentialDigest|identifier/);
 const audit=(await pool().query('select data from app.audit_events where data->>\'entityId\'=$1',[r.id])).rows;expect(audit).toHaveLength(1);expect(audit[0].data.verificationMethod).toBe('REGISTERED_EMAIL_CONFIRMED');expect(JSON.stringify(audit)).not.toMatch(/credentialDigest|recoveryUrl/);expect(JSON.stringify(audit)).not.toContain(token);
});
it('requires explicit identity verification, current operator password and an existing eligible customer',async()=>{
 const f=await fixture();await expect(issueCustomerRecovery(f.operator,{...f.input,identityConfirmed:false})).rejects.toThrow('RECOVERY_INPUT_INVALID');
 await expect(issueCustomerRecovery(f.operator,{...f.input,verificationReference:''})).rejects.toThrow('RECOVERY_INPUT_INVALID');
 await expect(issueCustomerRecovery(f.operator,{...f.input,operatorPassword:'Incorrect-Operator-Password!'})).rejects.toThrow('OPERATOR_REAUTHENTICATION_REQUIRED');
 await expect(issueCustomerRecovery(f.operator,{...f.input,email:randomUUID()+'@unknown.test'})).rejects.toThrow('RECOVERY_CUSTOMER_UNAVAILABLE');
 expect((await pool().query('select password from public."account" where "userId"=$1',[f.user.id])).rows).toHaveLength(1);
});
it('rejects customers, forged operators, cross-workspace operators, operator targets and shared global identities',async()=>{
 const f=await fixture(),buyer={...owner,userId:f.user.id,role:'customer'} as Actor;
 await expect(issueCustomerRecovery(buyer,f.input)).rejects.toThrow('STORE_ADMIN_REQUIRED');
 await expect(issueCustomerRecovery({...buyer,role:'owner'},f.input)).rejects.toThrow('MEMBERSHIP_REQUIRED');
 await expect(issueCustomerRecovery(otherOwner,f.input)).rejects.toThrow('NOT_FOUND');
 await expect(issueCustomerRecovery(f.operator,{...f.input,email:owner.email})).rejects.toThrow('RECOVERY_ACCOUNT_REVIEW_REQUIRED');
 await pool().query('insert into public.memberships(user_id,tenant_id,workspace_id,role)values($1,$2,$3,\'customer\')',[f.user.id,otherOwner.tenantId,otherOwner.workspaceId]);
 await expect(f.issue()).rejects.toThrow('RECOVERY_ACCOUNT_REVIEW_REQUIRED');
});
it('expires, replaces and explicitly revokes links without changing the current password',async()=>{
 const f=await fixture(),first=await f.issue();await pool().query('update public.verification set "expiresAt"=clock_timestamp()-interval \'1 minute\' where id=$1',[first.id]);await expect(inspectCustomerRecovery(secret(first.recoveryUrl))).rejects.toThrow('RECOVERY_UNAVAILABLE');
 const second=await f.issue(),third=await f.issue();await expect(inspectCustomerRecovery(secret(second.recoveryUrl))).rejects.toThrow('RECOVERY_UNAVAILABLE');await revokeCustomerRecovery(f.operator,third.id);await expect(inspectCustomerRecovery(secret(third.recoveryUrl))).rejects.toThrow('RECOVERY_UNAVAILABLE');
 const credential=(await pool().query('select password from public."account" where "userId"=$1',[f.user.id])).rows[0];expect(await verifyPassword({hash:credential.password,password:oldPassword})).toBe(true);
});
it('invalidates links when access, authority, account password or company policy changes',async()=>{
 for(const change of ['buyer','issuer','password','store']){
  const f=await fixture(),r=await f.issue(),token=secret(r.recoveryUrl);
  if(change==='buyer'){const m=(await pool().query('select * from app.store_memberships where store_id=$1 and owner_id=$2',[f.store.id,f.user.id])).rows[0];await transaction(owner,tx=>update(tx,owner,'store_memberships',m.id,{status:'REVOKED',data:{...m.data,eligible:false}}));}
  if(change==='issuer')await pool().query('update public.memberships set role=\'customer\' where user_id=$1',[f.operator.userId]);
  if(change==='password')await pool().query('update public."account" set password=$1 where "userId"=$2',[await hashPassword('Changed-Outside-Recovery-2026!'),f.user.id]);
  if(change==='store')await transaction(owner,tx=>update(tx,owner,'stores',f.store.id,{status:'ARCHIVED'}));
  await expect(completeCustomerRecovery({token,password:newPassword})).rejects.toThrow();
 }
});
it('serializes concurrent redemption and refuses a link in a different signed-in account',async()=>{
 const f=await fixture(),r=await f.issue(),token=secret(r.recoveryUrl);await expect(inspectCustomerRecovery(token,{id:owner.userId,email:owner.email!})).rejects.toThrow('RECOVERY_SIGN_OUT_REQUIRED');
 const results=await Promise.allSettled([1,2,3].map(()=>completeCustomerRecovery({token,password:newPassword})));expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
 expect((await listCustomerRecoveries(f.operator)).recoveries.some(item=>item.id===r.id)).toBe(false);
});
it('retains hosted synthetic gates and never activates or resets a real customer',async()=>{
 const f=await fixture();vi.stubEnv('TWELVESPEC_STOREFRONT_MODE','synthetic-pilot');vi.stubEnv('TWELVESPEC_SYNTHETIC_PILOT_APPROVED','1');vi.stubEnv('TWELVESPEC_COMMERCIAL_LIVE_APPROVED','0');vi.stubEnv('TWELVESPEC_CUSTOMER_DATA_APPROVED','0');
 try{await expect(issueCustomerRecovery(f.operator,{...f.input,email:'never-reset@example.com'})).rejects.toThrow('SYNTHETIC_CUSTOMER_REQUIRED');expect((await f.issue()).email).toBe(f.email);}finally{vi.unstubAllEnvs();}
});
it('bounds attempts including failed reauthentication and rejects cross-origin/oversized or invalid token requests',async()=>{
 const f=await fixture();for(let n=0;n<10;n++)await expect(issueCustomerRecovery(f.operator,{...f.input,operatorPassword:'Wrong-Reauthentication-2026!'})).rejects.toThrow('OPERATOR_REAUTHENTICATION_REQUIRED');await expect(f.issue()).rejects.toThrow('RECOVERY_RATE_LIMIT');
 for(const [headers,body,status]of [[{origin:'https://wrong.example'},JSON.stringify({action:'inspect',token:'x'.repeat(43)}),403],[{origin:process.env.APP_ORIGIN??'http://localhost:3001'},JSON.stringify({action:'inspect',token:'x'}),400],[{origin:process.env.APP_ORIGIN??'http://localhost:3001'},'x'.repeat(5000),413]] as const){const r=await customerRecoveryCompletePOST(new Request('http://localhost:3001/api/customer-recovery/complete',{method:'POST',headers:{...headers,'content-type':'application/json'},body}));expect(r.status).toBe(status);expect(r.headers.get('cache-control')).toContain('no-store');}
});
