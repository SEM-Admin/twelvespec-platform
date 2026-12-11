import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {hashPassword} from 'better-auth/crypto';
import {z} from 'zod';
import {pool,fail,create,update,event,type Actor,type Tx,type Row} from '../../kernel/src';
import {checkStoreWindow,companySlug,lockStorePolicy} from '../../stores/src/corporate';
import {getAuth,currentActor} from './auth';
import {storefrontMode} from './commercial-release';
import {originCheck,errorResponse} from './index';
import {boundedJson} from './bounded-json';
import {syntheticCustomerAllowed} from '../../kernel/src/commercial-scope.mjs';

const prefix='twelvespec-company-invite-v1:';
const envelope=z.object({tenantId:z.uuid(),workspaceId:z.uuid(),storeId:z.uuid(),email:z.email(),name:z.string().min(1).max(120),inviterId:z.string().min(1),priorBlockedMembership:z.string().nullable()}).strict();
type Envelope=z.infer<typeof envelope>;
type Invitation={id:string;identifier:string;value:string;expiresAt:Date};
type NativeIdentity={id:string;email:string};
const inputSchema=z.object({storeId:z.uuid(),email:z.email().max(254).transform(v=>v.toLowerCase()),name:z.string().trim().min(1).max(120)}).strict();
const tokenSchema=z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
export const privateHeaders={'Cache-Control':'private, no-store','Vary':'Cookie, x-workspace-id','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};

export function runtimeCheck(){if(process.env.TWELVESPEC_ENV==='production'&&!['quote-pilot','synthetic-pilot'].includes(storefrontMode()))fail('COMMERCIAL_INTAKE_PAUSED',503);}
function parse<T>(schema:z.ZodType<T>,value:unknown):T{const result=schema.safeParse(value);if(!result.success)fail('INVITATION_INPUT_INVALID',400);return result.data;}
export function storefrontOrigin(){
 const url=new URL(process.env.SHOP_ORIGIN??'http://localhost:3000');
 if(url.username||url.password||url.pathname!=='/'||url.search||url.hash||!['http:','https:'].includes(url.protocol)||(process.env.TWELVESPEC_ENV==='production'&&url.protocol!=='https:'))fail('STOREFRONT_ORIGIN_REQUIRED',503);
 return url.origin;
}
export async function serviceTransaction<T>(fn:(tx:Tx)=>Promise<T>){
 // This stays in the trusted authentication service, using the same restricted
 // server login as Better Auth. Never grant auth writes to ts_runtime or buyers.
 const tx=await pool().connect();try{await tx.query('begin');const result=await fn(tx);await tx.query('commit');return result;}catch(error){await tx.query('rollback');throw error;}finally{tx.release();}
}
export async function operatorScope(tx:Tx,a:Actor){
 if(!['owner','store_admin'].includes(a.role))fail('STORE_ADMIN_REQUIRED',403);
 const member=(await tx.query('select role from public.memberships where tenant_id=$1 and workspace_id=$2 and user_id=$3 for share',[a.tenantId,a.workspaceId,a.userId])).rows[0];
 if(member?.role!==a.role)fail('MEMBERSHIP_REQUIRED',403);
 await tx.query("select set_config('ts.tenant',$1,true),set_config('ts.workspace',$2,true),set_config('ts.user',$3,true),set_config('ts.role',$4,true)",[a.tenantId,a.workspaceId,a.userId,a.role]);
}
export async function scopedStore(tx:Tx,a:Actor,storeId:string){
 await lockStorePolicy(tx,a,storeId);
 const store=(await tx.query('select * from app.stores where tenant_id=$1 and workspace_id=$2 and id=$3',[a.tenantId,a.workspaceId,storeId])).rows[0] as Row|undefined;
 if(!store)fail('NOT_FOUND',404);checkStoreWindow(store);
 if(store.data.visibility!=='PRIVATE'||!store.data.slug)fail('PRIVATE_STOREFRONT_REQUIRED');companySlug(store.data.slug);return store;
}
function value(row:Invitation):Envelope{const parsed=envelope.safeParse(JSON.parse(row.value));if(!parsed.success)fail('INVITATION_UNAVAILABLE',410);if(!syntheticCustomerAllowed(process.env,parsed.data.email))fail('SYNTHETIC_INVITATION_EMAIL_REQUIRED',403);return parsed.data;}
async function blockedMembership(tx:Tx,data:Pick<Envelope,'tenantId'|'workspaceId'|'storeId'|'email'>){
 const row=(await tx.query(`select sm.id,sm.revision from app.store_memberships sm join public."user" u on u.id=sm.owner_id where sm.tenant_id=$1 and sm.workspace_id=$2 and sm.store_id=$3 and lower(u.email)=$4 and (sm.status<>'ACTIVE' or sm.data->>'eligible' is distinct from 'true') order by sm.id limit 1`,[data.tenantId,data.workspaceId,data.storeId,data.email])).rows[0];
 return row?`${row.id}:${row.revision}`:null;
}
async function findInvitation(tx:Tx,token:string,lock=false){
 const identifier=prefix+digest(parse(tokenSchema,token));
 const row=(await tx.query(`select * from public.verification where identifier=$1 and "expiresAt">clock_timestamp() ${lock?'for update':''}`,[identifier])).rows[0] as Invitation|undefined;
 if(!row)fail('INVITATION_UNAVAILABLE',410);return row;
}
async function invitationContext(tx:Tx,token:string){
 // Store policy locks precede invitation row locks in every operation, so a
 // revoke/reissue and an acceptance cannot grant access past each other.
 const initial=await findInvitation(tx,token),data=value(initial);
 const role=(await tx.query('select role from public.memberships where tenant_id=$1 and workspace_id=$2 and user_id=$3',[data.tenantId,data.workspaceId,data.inviterId])).rows[0]?.role;
 if(!['owner','store_admin'].includes(role))fail('INVITATION_UNAVAILABLE',410);
 const operator:Actor={tenantId:data.tenantId,workspaceId:data.workspaceId,userId:data.inviterId,role};
 await operatorScope(tx,operator);const store=await scopedStore(tx,operator,data.storeId);
 const row=await findInvitation(tx,token,true);
 if(row.id!==initial.id)fail('INVITATION_UNAVAILABLE',410);
 // A prior invitation cannot undo a later explicit company-access revocation.
 const blocked=await blockedMembership(tx,data);
 if(blocked&&blocked!==data.priorBlockedMembership)fail('INVITATION_UNAVAILABLE',410);
 return {row,data,operator,store};
}
const envelopeSql=`case when identifier like '${prefix}%' then value::jsonb else '{}'::jsonb end`;
export async function listCompanyInvitations(a:Actor){
 runtimeCheck();return serviceTransaction(async tx=>{
  await operatorScope(tx,a);
  const rows=(await tx.query(`select id,${envelopeSql} as data,"expiresAt" from public.verification where identifier like $1 and (${envelopeSql})->>'tenantId'=$2 and (${envelopeSql})->>'workspaceId'=$3 and "expiresAt">clock_timestamp() order by "createdAt" desc limit 200`,[prefix+'%',a.tenantId,a.workspaceId])).rows;
  return {invitations:rows.map(row=>({id:row.id,storeId:row.data.storeId,email:row.data.email,name:row.data.name,expiresAt:row.expiresAt,status:'PENDING'})),delivery:'MANUAL_SECURE_LINK'};
 });
}
export async function createCompanyInvitation(a:Actor,input:unknown){
 runtimeCheck();const i=parse(inputSchema,input),origin=storefrontOrigin();
 if((process.env.TWELVESPEC_ENV!=='production'&&!i.email.endsWith('.test'))||!syntheticCustomerAllowed(process.env,i.email))fail('SYNTHETIC_INVITATION_EMAIL_REQUIRED',403);
 return serviceTransaction(async tx=>{
  await operatorScope(tx,a);const store=await scopedStore(tx,a,i.storeId);
  await tx.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[`${a.tenantId}/${a.workspaceId}/invitation-issuer/${a.userId}`]);
  const count=(await tx.query("select count(*)::int as n from app.audit_events where tenant_id=$1 and workspace_id=$2 and owner_id=$3 and title='stores.invitation_created' and created_at>clock_timestamp()-interval '1 hour'",[a.tenantId,a.workspaceId,a.userId])).rows[0].n;
  if(count>=50)fail('INVITATION_RATE_LIMIT',429);
  const scope={tenantId:a.tenantId,workspaceId:a.workspaceId,storeId:store.id,email:i.email};
  const data:Envelope={...scope,name:i.name,inviterId:a.userId,priorBlockedMembership:await blockedMembership(tx,scope)};
  await tx.query(`delete from public.verification where identifier like $1 and (${envelopeSql})->>'tenantId'=$2 and (${envelopeSql})->>'workspaceId'=$3 and (${envelopeSql})->>'storeId'=$4 and (${envelopeSql})->>'email'=$5`,[prefix+'%',a.tenantId,a.workspaceId,store.id,i.email]);
  const token=randomBytes(32).toString('base64url'),id=randomUUID();
  const row=(await tx.query('insert into public.verification(id,identifier,value,"expiresAt","createdAt","updatedAt") values($1,$2,$3,clock_timestamp()+interval \'48 hours\',clock_timestamp(),clock_timestamp()) returning "expiresAt"',[id,prefix+digest(token),JSON.stringify(data)])).rows[0];
  await event(tx,a,'stores.invitation_created',id,{storeId:store.id,recipientEmailHash:digest(i.email),delivery:'MANUAL_SECURE_LINK'});
  return {id,email:i.email,name:i.name,storeId:store.id,expiresAt:row.expiresAt,invitationUrl:`${origin}/join#invitation=${token}`,delivery:'MANUAL_SECURE_LINK',emailSent:false};
 });
}
export async function revokeCompanyInvitation(a:Actor,id:unknown){
 runtimeCheck();const invitationId=parse(z.uuid(),id);return serviceTransaction(async tx=>{
  await operatorScope(tx,a);
  const initial=(await tx.query('select * from public.verification where id=$1 and identifier like $2',[invitationId,prefix+'%'])).rows[0] as Invitation|undefined;
  if(!initial)fail('NOT_FOUND',404);const data=value(initial);if(data.tenantId!==a.tenantId||data.workspaceId!==a.workspaceId)fail('NOT_FOUND',404);
  await lockStorePolicy(tx,a,data.storeId);await tx.query('delete from public.verification where id=$1',[initial.id]);
  await event(tx,a,'stores.invitation_revoked',initial.id,{storeId:data.storeId});return {revoked:true};
 });
}
export async function inspectCompanyInvitation(token:string,identity?:NativeIdentity){
 runtimeCheck();return serviceTransaction(async tx=>{const {data,row,store}=await invitationContext(tx,token);return {email:data.email,name:data.name,storeTitle:store.title,expiresAt:row.expiresAt,sessionState:!identity?'NONE':identity.email.toLowerCase()===data.email?'MATCH':'DIFFERENT'};});
}
export async function acceptCompanyInvitation(input:{token:string;password?:string},identity?:NativeIdentity){
 runtimeCheck();parse(z.object({token:tokenSchema,password:z.string().min(12).max(128).optional()}).strict(),input);
 return serviceTransaction(async tx=>{
  const {data,row,operator,store}=await invitationContext(tx,input.token);
  if(identity&&identity.email.toLowerCase()!==data.email)fail('INVITATION_EMAIL_MISMATCH',403);
  await tx.query('select pg_advisory_xact_lock(hashtextextended($1,0))',['native-account/'+data.email]);
  const existing=(await tx.query('select id,email from public."user" where lower(email)=$1',[data.email])).rows as NativeIdentity[];
  if(existing.length>1)fail('ACCOUNT_REVIEW_REQUIRED',409);
  let userId:string,signInRequired=false;
  if(existing.length){
   if(!identity)fail('INVITATION_SIGN_IN_REQUIRED',401);
   if(identity.id!==existing[0].id)fail('INVITATION_EMAIL_MISMATCH',403);userId=identity.id;
  }else{
   if(identity)fail('INVITATION_EMAIL_MISMATCH',403);if(!input.password)fail('INVITATION_PASSWORD_REQUIRED',400);
   userId=randomUUID();const password=await hashPassword(input.password);
   await tx.query('insert into public."user"(id,name,email) values($1,$2,$3)',[userId,data.name,data.email]);
   await tx.query('insert into public."account"(id,"accountId","providerId","userId",password)values($1,$2,\'credential\',$2,$3)',[randomUUID(),userId,password]);signInRequired=true;
  }
  // This invitation grants customer access only; it never overwrites an existing
  // workspace role or changes any existing authentication credential.
  await tx.query('insert into public.memberships(user_id,tenant_id,workspace_id,role)values($1,$2,$3,\'customer\') on conflict(tenant_id,workspace_id,user_id) do nothing',[userId,data.tenantId,data.workspaceId]);
  const member=(await tx.query('select * from app.store_memberships where tenant_id=$1 and workspace_id=$2 and store_id=$3 and owner_id=$4 order by created_at limit 1 for update',[data.tenantId,data.workspaceId,data.storeId,userId])).rows[0] as Row|undefined;
  const memberData={...member?.data,userId,eligible:true,approvedBy:operator.userId,invitationId:row.id};
  const membership=member?await update(tx,operator,'store_memberships',member.id,{status:'ACTIVE',data:memberData}):await create(tx,operator,'store_memberships',{title:data.name,status:'ACTIVE',store_id:store.id,owner_id:userId,data:memberData});
  await tx.query('delete from public.verification where id=$1',[row.id]);
  const recipientRole=(await tx.query('select role from public.memberships where tenant_id=$1 and workspace_id=$2 and user_id=$3 for share',[data.tenantId,data.workspaceId,userId])).rows[0].role;
  const recipient:Actor={tenantId:data.tenantId,workspaceId:data.workspaceId,userId,role:recipientRole};
  await tx.query("select set_config('ts.user',$1,true),set_config('ts.role',$2,true)",[userId,recipient.role]);
  await event(tx,recipient,'stores.invitation_accepted',membership.id,{storeId:store.id,buyerId:userId,authorizedBy:operator.userId,invitationId:row.id});
  return {accepted:true,signInRequired,workspaceId:data.workspaceId,storePath:'/'+companySlug(store.data.slug)};
 });
}
async function body(req:Request){
 originCheck(req);return boundedJson(req,4096);
}
function invitationError(error:unknown){const response=errorResponse(error);Object.entries(privateHeaders).forEach(([key,value])=>response.headers.set(key,value));return response;}
export async function companyInvitationsGET(req:Request){try{const {actor}=await currentActor(req.headers);return Response.json(await listCompanyInvitations(actor),{headers:privateHeaders});}catch(error){return invitationError(error);}}
export async function companyInvitationsPOST(req:Request){try{
 const input=parse(z.discriminatedUnion('action',[z.object({action:z.literal('create'),input:inputSchema}).strict(),z.object({action:z.literal('revoke'),id:z.uuid()}).strict()]),await body(req));const {actor}=await currentActor(req.headers);
 return Response.json(input.action==='create'?await createCompanyInvitation(actor,input.input):await revokeCompanyInvitation(actor,input.id),{headers:privateHeaders});
}catch(error){return invitationError(error);}}
export async function companyInvitationAcceptPOST(req:Request){try{
 const input=parse(z.discriminatedUnion('action',[z.object({action:z.literal('inspect'),token:tokenSchema}).strict(),z.object({action:z.literal('accept'),token:tokenSchema,password:z.string().min(12).max(128).optional()}).strict()]),await body(req));
 const session=await getAuth().api.getSession({headers:req.headers}),identity=session?.user;
 return Response.json(input.action==='inspect'?await inspectCompanyInvitation(input.token,identity):await acceptCompanyInvitation({token:input.token,...('password'in input?{password:input.password}:{})},identity),{headers:privateHeaders});
}catch(error){return invitationError(error);}}
