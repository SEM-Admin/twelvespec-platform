import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {beforeAll,expect,it,vi} from 'vitest';
import {verifyPassword} from 'better-auth/crypto';
import {actors} from '../helpers';
import {create,pool,transaction,update,type Actor,type Row} from '../../packages/kernel/src';
import {getAuth} from '../../packages/server/src/auth';
import {createCompanyInvitation,listCompanyInvitations,revokeCompanyInvitation,inspectCompanyInvitation,acceptCompanyInvitation,companyInvitationAcceptPOST} from '../../packages/server/src/company-invitations';
import {handleStores} from '../../packages/stores/src';
import {privateCompanyStore} from '../../packages/stores/src/corporate';
let owner:Actor,customer:Actor,otherOwner:Actor;
beforeAll(async()=>({owner,customer,otherOwner}=await actors()));
const password='Synthetic-Invitation-Only-2026!';
const token=(url:string)=>new URLSearchParams(new URL(url).hash.slice(1)).get('invitation')!;
async function fixture(email=randomUUID()+'@company.example.test',issuer?:Actor){
 const operator=issuer??owner;
 const store=await transaction(operator,tx=>create(tx,operator,'stores',{title:'SYNTHETIC invited team',status:'ACTIVE',data:{slug:'invited-'+randomUUID(),visibility:'PRIVATE',synthetic:true}}));
 const invitation=await createCompanyInvitation(operator,{storeId:store.id,email,name:'SYNTHETIC invited buyer'});return {store,invitation,secret:token(invitation.invitationUrl),email};
}
it('creates a private single-use invitation, stores only a digest and does not create users, memberships or send mail',async()=>{
 const f=await fixture();expect(f.invitation.emailSent).toBe(false);expect(new URL(f.invitation.invitationUrl).pathname).toBe('/join');expect(new URL(f.invitation.invitationUrl).search).toBe('');
 expect((await pool().query('select id from public."user" where email=$1',[f.email])).rowCount).toBe(0);
 const saved=(await pool().query('select * from public.verification where id=$1',[f.invitation.id])).rows[0];expect(saved.identifier).not.toContain(f.secret);expect(saved.value).not.toContain(f.secret);
 expect(new Date(saved.expiresAt).getTime()-Date.now()).toBeGreaterThan(47*3600000);
 const pending=await listCompanyInvitations(owner);expect(pending.invitations.find(r=>r.id===f.invitation.id)?.email).toBe(f.email);expect(JSON.stringify(pending)).not.toMatch(/invitationUrl|identifier/);expect(JSON.stringify(pending)).not.toContain(f.secret);
 const audit=(await pool().query('select data from app.audit_events where data->>\'entityId\'=$1',[f.invitation.id])).rows;expect(audit).toHaveLength(1);expect(JSON.stringify(audit)).not.toContain(f.secret);
});
it('creates native password credentials atomically, signs in through Better Auth and opens only the invited company',async()=>{
 const f=await fixture(),result=await acceptCompanyInvitation({token:f.secret,password});expect(result).toMatchObject({accepted:true,signInRequired:true,workspaceId:owner.workspaceId,storePath:'/'+f.store.data.slug});
 const user=(await pool().query('select * from public."user" where email=$1',[f.email])).rows[0];expect(user.emailVerified).toBe(false);
 const credential=(await pool().query('select password,"providerId" from public."account" where "userId"=$1',[user.id])).rows[0];expect(credential.providerId).toBe('credential');expect(credential.password).not.toBe(password);expect(await verifyPassword({hash:credential.password,password})).toBe(true);
 const response=await getAuth().api.signInEmail({body:{email:f.email,password},headers:new Headers({origin:process.env.APP_ORIGIN??'http://localhost:3001'}),asResponse:true});expect(response.status).toBe(200);expect((await response.json()).user.id).toBe(user.id);
 const buyer:Actor={...owner,userId:user.id,role:'customer'};expect((await transaction(buyer,tx=>privateCompanyStore(tx,buyer,f.store.data.slug))).store.id).toBe(f.store.id);
 await expect(transaction(customer,tx=>privateCompanyStore(tx,customer,f.store.data.slug))).rejects.toThrow('NOT_FOUND');
 await expect(inspectCompanyInvitation(f.secret)).rejects.toThrow('INVITATION_UNAVAILABLE');
 await expect(acceptCompanyInvitation({token:f.secret,password})).rejects.toThrow('INVITATION_UNAVAILABLE');
 expect((await pool().query('select id from public."user" where email=$1',[f.email])).rowCount).toBe(1);
});
it('blocks creating or redeeming a real-recipient invitation in hosted synthetic scope while allowing reserved test recipients',async()=>{
 const legacy=await fixture(),realEmail=randomUUID()+'@legacy.example.com';
 const saved=(await pool().query('select value from public.verification where id=$1',[legacy.invitation.id])).rows[0];
 await pool().query('update public.verification set value=$1 where id=$2',[JSON.stringify({...JSON.parse(saved.value),email:realEmail}),legacy.invitation.id]);
 vi.stubEnv('TWELVESPEC_STOREFRONT_MODE','synthetic-pilot');vi.stubEnv('TWELVESPEC_SYNTHETIC_PILOT_APPROVED','1');vi.stubEnv('TWELVESPEC_COMMERCIAL_LIVE_APPROVED','0');vi.stubEnv('TWELVESPEC_CUSTOMER_DATA_APPROVED','0');
 try{
  await expect(createCompanyInvitation(owner,{storeId:legacy.store.id,email:realEmail,name:'Blocked real recipient'})).rejects.toThrow('SYNTHETIC_INVITATION_EMAIL_REQUIRED');
  await expect(inspectCompanyInvitation(legacy.secret)).rejects.toThrow('SYNTHETIC_INVITATION_EMAIL_REQUIRED');
  await expect(acceptCompanyInvitation({token:legacy.secret,password})).rejects.toThrow('SYNTHETIC_INVITATION_EMAIL_REQUIRED');
  expect((await pool().query('select id from public."user" where email=$1',[realEmail])).rowCount).toBe(0);
  expect((await pool().query('select id from public.verification where id=$1',[legacy.invitation.id])).rowCount).toBe(1);
  const allowed=await fixture();expect((await acceptCompanyInvitation({token:allowed.secret,password})).accepted).toBe(true);
 }finally{vi.unstubAllEnvs();}
});
it('requires existing account authentication and never resets its credentials or downgrades its workspace role',async()=>{
 const email=(await pool().query('select email from public."user" where id=$1',[owner.userId])).rows[0].email;
 const f=await fixture(email),before=(await pool().query('select * from public."account" where "userId"=$1 order by id',[owner.userId])).rows;
 await expect(acceptCompanyInvitation({token:f.secret,password:'Attacker-Replacement-Password!'})).rejects.toThrow('INVITATION_SIGN_IN_REQUIRED');
 await expect(acceptCompanyInvitation({token:f.secret},{id:customer.userId,email:customer.email!})).rejects.toThrow('INVITATION_EMAIL_MISMATCH');
 await expect(acceptCompanyInvitation({token:f.secret},{id:customer.userId,email})).rejects.toThrow('INVITATION_EMAIL_MISMATCH');
 expect((await acceptCompanyInvitation({token:f.secret},{id:owner.userId,email})).signInRequired).toBe(false);
 expect((await pool().query('select * from public."account" where "userId"=$1 order by id',[owner.userId])).rows).toEqual(before);
 expect((await pool().query('select role from public.memberships where user_id=$1 and workspace_id=$2',[owner.userId,owner.workspaceId])).rows[0].role).toBe('owner');
});
it('allows an authenticated existing user to join a second workspace without changing the first membership',async()=>{
 const id=randomUUID(),email=id+'@second-workspace.example.test';await pool().query('insert into public."user"(id,name,email)values($1,$2,$3)',[id,'SYNTHETIC second-workspace member',email]);await pool().query('insert into memberships(user_id,tenant_id,workspace_id,role)values($1,$2,$3,\'manager\')',[id,otherOwner.tenantId,otherOwner.workspaceId]);
 const f=await fixture(email),result=await acceptCompanyInvitation({token:f.secret},{id,email});expect(result.workspaceId).toBe(owner.workspaceId);
 expect((await pool().query('select role from memberships where workspace_id=$1 and user_id=$2',[owner.workspaceId,id])).rows[0].role).toBe('customer');
 expect((await pool().query('select role from memberships where workspace_id=$1 and user_id=$2',[otherOwner.workspaceId,id])).rows[0].role).toBe('manager');
});
it('serializes concurrent acceptance and makes exactly one native account and company membership',async()=>{
 const f=await fixture(),results=await Promise.allSettled([1,2,3].map(()=>acceptCompanyInvitation({token:f.secret,password})));
 expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);expect(results.filter(r=>r.status==='rejected').map(r=>(r as PromiseRejectedResult).reason.message)).toEqual(['INVITATION_UNAVAILABLE','INVITATION_UNAVAILABLE']);
 const counts=(await pool().query('select count(*)::int n from app.store_memberships where store_id=$1',[f.store.id])).rows[0];expect(counts.n).toBe(1);
});
it('expires, replaces and revokes unused invitations without granting or revoking active memberships',async()=>{
 const f=await fixture();await pool().query('update public.verification set "expiresAt"=now()-interval \'1 minute\' where id=$1',[f.invitation.id]);await expect(inspectCompanyInvitation(f.secret)).rejects.toThrow('INVITATION_UNAVAILABLE');
 const replacement=await createCompanyInvitation(owner,{storeId:f.store.id,email:f.email,name:'SYNTHETIC renewed buyer'});expect(replacement.id).not.toBe(f.invitation.id);await expect(inspectCompanyInvitation(f.secret)).rejects.toThrow('INVITATION_UNAVAILABLE');
 const second=await createCompanyInvitation(owner,{storeId:f.store.id,email:f.email,name:'SYNTHETIC replacement buyer'});await expect(inspectCompanyInvitation(token(replacement.invitationUrl))).rejects.toThrow('INVITATION_UNAVAILABLE');
 await revokeCompanyInvitation(owner,second.id);await expect(acceptCompanyInvitation({token:token(second.invitationUrl),password})).rejects.toThrow('INVITATION_UNAVAILABLE');
 expect((await pool().query('select id from public."user" where email=$1',[f.email])).rowCount).toBe(0);
});
it('rejects customers, cross-workspace operators, forged roles, non-private stores and real recipient emails in development',async()=>{
 const f=await fixture();await expect(createCompanyInvitation(customer,{storeId:f.store.id,email:randomUUID()+'@example.test',name:'SYNTHETIC denied'})).rejects.toThrow('STORE_ADMIN_REQUIRED');
 await expect(createCompanyInvitation(otherOwner,{storeId:f.store.id,email:randomUUID()+'@example.test',name:'SYNTHETIC denied'})).rejects.toThrow('NOT_FOUND');
 await expect(createCompanyInvitation({...customer,role:'owner'},{storeId:f.store.id,email:randomUUID()+'@example.test',name:'SYNTHETIC denied'})).rejects.toThrow('MEMBERSHIP_REQUIRED');
 await expect(listCompanyInvitations(customer)).rejects.toThrow('STORE_ADMIN_REQUIRED');await expect(revokeCompanyInvitation(otherOwner,f.invitation.id)).rejects.toThrow('NOT_FOUND');
 await expect(createCompanyInvitation(owner,{storeId:f.store.id,email:'never-send@example.com',name:'SYNTHETIC denied'})).rejects.toThrow('SYNTHETIC_INVITATION_EMAIL_REQUIRED');
 await transaction(owner,tx=>update(tx,owner,'stores',f.store.id,{data:{...f.store.data,visibility:'PUBLIC'}}));await expect(inspectCompanyInvitation(f.secret)).rejects.toThrow('PRIVATE_STOREFRONT_REQUIRED');
});
it('invalidates outstanding invitations when the issuer loses store authority or the company closes',async()=>{
 const adminId=randomUUID(),email=adminId+'@admin.example.test';await pool().query('insert into public."user"(id,name,email)values($1,$2,$3)',[adminId,'SYNTHETIC company administrator',email]);await pool().query('insert into public.memberships(user_id,tenant_id,workspace_id,role)values($1,$2,$3,\'store_admin\')',[adminId,owner.tenantId,owner.workspaceId]);
 const admin={...owner,userId:adminId,role:'store_admin'} as Actor,f=await fixture(undefined,admin);await pool().query('update public.memberships set role=\'customer\' where user_id=$1',[adminId]);await expect(acceptCompanyInvitation({token:f.secret,password})).rejects.toThrow('INVITATION_UNAVAILABLE');
 const closed=await fixture();await transaction(owner,tx=>update(tx,owner,'stores',closed.store.id,{status:'ARCHIVED'}));await expect(acceptCompanyInvitation({token:closed.secret,password})).rejects.toThrow('STORE_NOT_ACTIVE');
});
it('cannot undo a later access revocation, but permits a new explicit administrator invitation',async()=>{
 const email=(await pool().query('select email from public."user" where id=$1',[customer.userId])).rows[0].email,f=await fixture(email);
 const member=await transaction(owner,tx=>handleStores(tx,owner,'add_member',{storeId:f.store.id,userId:customer.userId,name:'SYNTHETIC buyer'})) as Row;
 await transaction(owner,tx=>handleStores(tx,owner,'revoke_member',{id:member.id}));await expect(acceptCompanyInvitation({token:f.secret},{id:customer.userId,email})).rejects.toThrow('INVITATION_UNAVAILABLE');
 const renewed=await createCompanyInvitation(owner,{storeId:f.store.id,email,name:'SYNTHETIC renewed member'});await acceptCompanyInvitation({token:token(renewed.invitationUrl)},{id:customer.userId,email});
 expect((await transaction(customer,tx=>privateCompanyStore(tx,customer,f.store.data.slug))).store.id).toBe(f.store.id);
});
it('bounds HTTP inputs and enforces same-origin JSON before any secret lookup',async()=>{
 for(const [headers,payload,status] of [[{'content-type':'application/json',origin:'https://foreign.example.test'},{action:'inspect',token:'a'.repeat(43)},403],[{origin:process.env.APP_ORIGIN??'http://localhost:3001'},{action:'inspect'},415],[{'content-type':'application/json',origin:process.env.APP_ORIGIN??'http://localhost:3001'},{action:'inspect',token:'a'.repeat(43),padding:'x'.repeat(5000)},413]] as const){
  const response=await companyInvitationAcceptPOST(new Request('http://localhost:3001/api/company-invitations/accept',{method:'POST',headers,body:JSON.stringify(payload)}));expect(response.status).toBe(status);expect(response.headers.get('cache-control')).toContain('no-store');
 }
 const response=await companyInvitationAcceptPOST(new Request('http://localhost:3001/api/company-invitations/accept',{method:'POST',headers:{origin:process.env.APP_ORIGIN??'http://localhost:3001','content-type':'application/json'},body:'{'}));expect(response.status).toBe(400);
 let cancelled=false;const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(5000));},cancel(){cancelled=true;}});
 const oversized=new Request('http://localhost:3001/api/company-invitations/accept',{method:'POST',headers:{origin:process.env.APP_ORIGIN??'http://localhost:3001','content-type':'application/json','content-length':'10'},body:stream,duplex:'half'} as RequestInit&{duplex:'half'});
 expect((await companyInvitationAcceptPOST(oversized)).status).toBe(413);expect(cancelled).toBe(true);
});
it('runs the complete native-auth onboarding under a non-bypass service role while ts_runtime cannot create authentication records',async()=>{
 const f=await fixture(),role='ts_invitation_test_'+randomUUID().replaceAll('-','');
 await pool().query(`create role ${role} nologin inherit nosuperuser nobypassrls`);
 try{
  await pool().query(`grant ts_runtime to ${role};grant usage on schema public to ${role}`);
  for(const table of ['user','account','session','verification','memberships','rateLimit']){
   await pool().query(`alter table public."${table}" enable row level security;grant select,insert,update,delete on public."${table}" to ${role};create policy ${role} on public."${table}" for all to ${role} using(true) with check(true)`);
  }
  await expect(transaction(customer,tx=>tx.query('insert into public.verification(id,identifier,value,"expiresAt") values($1,$2,$3,now())',[randomUUID(),'forged-invitation','{}']))).rejects.toMatchObject({code:'42501'});
  const url=new URL(process.env.DATABASE_URL!);url.searchParams.set('options','-c role='+role);
  const source=`const kernel=await import('./packages/kernel/src/index.ts'),invitations=await import('./packages/server/src/company-invitations.ts'),auth=await import('./packages/server/src/auth.ts');const {pool}=kernel.default??kernel;const {createCompanyInvitation,acceptCompanyInvitation}=invitations.default??invitations;const {getAuth}=auth.default??auth;
   const role=(await pool().query('select rolsuper,rolbypassrls from pg_roles where rolname=current_user')).rows[0];if(role.rolsuper||role.rolbypassrls)throw Error('ROLE_NOT_RESTRICTED');
   const email=crypto.randomUUID()+'@restricted.example.test',password='Synthetic-Restricted-Only-2026!';const invitation=await createCompanyInvitation(JSON.parse(process.env.INVITATION_TEST_ACTOR),{storeId:process.env.INVITATION_TEST_STORE,email,name:'SYNTHETIC restricted-role buyer'});const token=new URLSearchParams(new URL(invitation.invitationUrl).hash.slice(1)).get('invitation');await acceptCompanyInvitation({token,password});
   const response=await getAuth().api.signInEmail({body:{email,password},asResponse:true});if(response.status!==200)throw Error('NATIVE_SIGN_IN_FAILED');await pool().end();console.log('RESTRICTED_NATIVE_ONBOARDING_PASS');`;
  const result=await promisify(execFile)(process.execPath,['--import','tsx','--input-type=module','-e',source],{cwd:process.cwd(),env:{...process.env,DATABASE_URL:url.toString(),INVITATION_TEST_ACTOR:JSON.stringify(owner),INVITATION_TEST_STORE:f.store.id},timeout:20000,maxBuffer:10000});expect(result.stdout).toContain('RESTRICTED_NATIVE_ONBOARDING_PASS');
 }finally{await pool().query(`drop owned by ${role};revoke ts_runtime from ${role};drop role ${role}`);}
});
it('caps invitation issuance per operator without enabling any production contact-only intake',async()=>{
 const adminId=randomUUID();await pool().query('insert into public."user"(id,name,email) values($1,$2,$3)',[adminId,'SYNTHETIC bounded operator',adminId+'@admin.example.test']);await pool().query('insert into public.memberships(user_id,tenant_id,workspace_id,role)values($1,$2,$3,\'store_admin\')',[adminId,owner.tenantId,owner.workspaceId]);
 const admin={...owner,userId:adminId,role:'store_admin'} as Actor,f=await fixture(undefined,admin);
 await transaction(admin,async tx=>{for(let n=0;n<49;n++)await create(tx,admin,'audit_events',{title:'stores.invitation_created',status:'RECORDED',data:{synthetic:true}});});
 await expect(createCompanyInvitation(admin,{storeId:f.store.id,email:randomUUID()+'@company.example.test',name:'SYNTHETIC over limit'})).rejects.toThrow('INVITATION_RATE_LIMIT');
 const prior=process.env.TWELVESPEC_ENV;try{process.env.TWELVESPEC_ENV='production';await expect(inspectCompanyInvitation(f.secret)).rejects.toThrow('COMMERCIAL_INTAKE_PAUSED');}finally{if(prior===undefined)delete process.env.TWELVESPEC_ENV;else process.env.TWELVESPEC_ENV=prior;}
});
