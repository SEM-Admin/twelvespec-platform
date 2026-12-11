import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {hashPassword,verifyPassword} from 'better-auth/crypto';
import {z} from 'zod';
import {event,fail,pool,type Actor,type Tx} from '../../kernel/src';
import {syntheticCustomerAllowed} from '../../kernel/src/commercial-scope.mjs';
import {currentActor,getAuth} from './auth';
import {originCheck,errorResponse} from './index';
import {boundedJson} from './bounded-json';
import {lockStorePolicy} from '../../stores/src/corporate';
import {privateHeaders,runtimeCheck,storefrontOrigin,serviceTransaction,operatorScope,scopedStore} from './company-invitations';

const prefix='twelvespec-customer-recovery-v1:';
const digest=(v:string)=>createHash('sha256').update(v).digest('hex');
const tokenSchema=z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const issueSchema=z.object({storeId:z.uuid(),email:z.email().max(254).transform(v=>v.toLowerCase()),operatorPassword:z.string().min(12).max(128),identityConfirmed:z.literal(true),verificationMethod:z.enum(['REGISTERED_EMAIL_CONFIRMED','KNOWN_COMPANY_CONTACT_CONFIRMED']),verificationReference:z.string().trim().min(8).max(160)}).strict();
const envelope=z.object({tenantId:z.uuid(),workspaceId:z.uuid(),storeId:z.uuid(),userId:z.string(),email:z.email(),issuerId:z.string(),credentialId:z.string(),credentialDigest:z.string().length(64),membershipId:z.uuid(),membershipRevision:z.number().int()}).strict();
type Envelope=z.infer<typeof envelope>;
type Recovery={id:string;identifier:string;value:string;expiresAt:Date};
type Identity={id:string;email:string};
const envelopeSql=`case when identifier like '${prefix}%' then value::jsonb else '{}'::jsonb end`;
function parse<T>(schema:z.ZodType<T>,input:unknown):T{const r=schema.safeParse(input);if(!r.success)fail('RECOVERY_INPUT_INVALID',400);return r.data;}
function syntheticCheck(email:string){if((process.env.TWELVESPEC_ENV!=='production'&&!email.endsWith('.test'))||!syntheticCustomerAllowed(process.env,email))fail('SYNTHETIC_CUSTOMER_REQUIRED',403);}
async function issueAttempt(a:Actor){
 // Keep attempts outside the business transaction so failed reauthentication
 // cannot roll back the limit. The key contains no password or recovery secret.
 const now=Date.now(),key='customer-recovery-issue/'+a.userId;
 const row=(await pool().query(`insert into public."rateLimit"(id,key,count,"lastRequest")values($1,$1,1,$2) on conflict(key)do update set count=case when "rateLimit"."lastRequest"<$2-600000 then 1 else "rateLimit".count+1 end,"lastRequest"=case when "rateLimit"."lastRequest"<$2-600000 then $2 else "rateLimit"."lastRequest" end returning count`,[key,now])).rows[0];
 if(row.count>10)fail('RECOVERY_RATE_LIMIT',429);
}
function saved(row:Recovery){const r=envelope.safeParse(JSON.parse(row.value));if(!r.success)fail('RECOVERY_UNAVAILABLE',410);syntheticCheck(r.data.email);return r.data;}
async function customer(tx:Tx,a:Actor,storeId:string,email:string){
 const users=(await tx.query('select id,email from public."user" where lower(email)=$1',[email])).rows;
 if(users.length!==1)fail('RECOVERY_CUSTOMER_UNAVAILABLE',404);
 const u=users[0],roles=(await tx.query('select tenant_id,workspace_id,role from public.memberships where user_id=$1 for share',[u.id])).rows;
 // Passwords are global identities. A company administrator must never reset an
 // operator or an identity belonging to another workspace, even if also invited.
 if(!roles.length||roles.some(m=>m.role!=='customer'||m.tenant_id!==a.tenantId||m.workspace_id!==a.workspaceId))fail('RECOVERY_ACCOUNT_REVIEW_REQUIRED',409);
 const memberships=(await tx.query("select id,revision from app.store_memberships where tenant_id=$1 and workspace_id=$2 and store_id=$3 and owner_id=$4 and status='ACTIVE' and data->>'eligible'='true'",[a.tenantId,a.workspaceId,storeId,u.id])).rows;
 if(memberships.length!==1)fail('RECOVERY_CUSTOMER_UNAVAILABLE',404);
 const accounts=(await tx.query('select id,password from public."account" where "userId"=$1 and "providerId"=\'credential\' for update',[u.id])).rows;
 if(accounts.length!==1||!accounts[0].password)fail('RECOVERY_ACCOUNT_REVIEW_REQUIRED',409);
 return {user:u,membership:memberships[0],credential:accounts[0]};
}
async function find(tx:Tx,token:string,lock=false){const row=(await tx.query(`select * from public.verification where identifier=$1 and "expiresAt">clock_timestamp() ${lock?'for update':''}`,[prefix+digest(parse(tokenSchema,token))])).rows[0] as Recovery|undefined;if(!row)fail('RECOVERY_UNAVAILABLE',410);return row;}
async function context(tx:Tx,token:string,identity?:Identity){
 const initial=await find(tx,token),data=saved(initial);
 if(identity&&(identity.id!==data.userId||identity.email.toLowerCase()!==data.email))fail('RECOVERY_SIGN_OUT_REQUIRED',403);
 const role=(await tx.query('select role from public.memberships where tenant_id=$1 and workspace_id=$2 and user_id=$3',[data.tenantId,data.workspaceId,data.issuerId])).rows[0]?.role;
 if(!['owner','store_admin'].includes(role))fail('RECOVERY_UNAVAILABLE',410);
 const operator:Actor={tenantId:data.tenantId,workspaceId:data.workspaceId,userId:data.issuerId,role};
 await operatorScope(tx,operator);const store=await scopedStore(tx,operator,data.storeId);
 await tx.query('select pg_advisory_xact_lock(hashtextextended($1,0))',['native-account/'+data.email]);
 const current=await customer(tx,operator,data.storeId,data.email),row=await find(tx,token,true);
 if(row.id!==initial.id||current.user.id!==data.userId||current.membership.id!==data.membershipId||current.membership.revision!==data.membershipRevision||current.credential.id!==data.credentialId||digest(current.credential.password)!==data.credentialDigest)fail('RECOVERY_UNAVAILABLE',410);
 return {row,data,operator,store};
}
export async function issueCustomerRecovery(a:Actor,input:unknown){
 runtimeCheck();const i=parse(issueSchema,input);syntheticCheck(i.email);const origin=storefrontOrigin();
 if(!['owner','store_admin'].includes(a.role))fail('STORE_ADMIN_REQUIRED',403);await issueAttempt(a);
 return serviceTransaction(async tx=>{
  await operatorScope(tx,a);const store=await scopedStore(tx,a,i.storeId);
  await tx.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[`${a.tenantId}/${a.workspaceId}/recovery-issuer/${a.userId}`]);
  const count=(await tx.query("select count(*)::int n from app.audit_events where tenant_id=$1 and workspace_id=$2 and owner_id=$3 and title='stores.recovery_issued' and created_at>clock_timestamp()-interval '1 hour'",[a.tenantId,a.workspaceId,a.userId])).rows[0].n;
  if(count>=5)fail('RECOVERY_RATE_LIMIT',429);
  const credentials=(await tx.query('select password from public."account" where "userId"=$1 and "providerId"=\'credential\'',[a.userId])).rows;
  if(credentials.length!==1||!credentials[0].password||!await verifyPassword({hash:credentials[0].password,password:i.operatorPassword}))fail('OPERATOR_REAUTHENTICATION_REQUIRED',403);
  await tx.query('select pg_advisory_xact_lock(hashtextextended($1,0))',['native-account/'+i.email]);
  const c=await customer(tx,a,store.id,i.email),id=randomUUID(),token=randomBytes(32).toString('base64url');
  const data:Envelope={tenantId:a.tenantId,workspaceId:a.workspaceId,storeId:store.id,userId:c.user.id,email:i.email,issuerId:a.userId,credentialId:c.credential.id,credentialDigest:digest(c.credential.password),membershipId:c.membership.id,membershipRevision:c.membership.revision};
  await tx.query(`delete from public.verification where identifier like $1 and (${envelopeSql})->>'userId'=$2`,[prefix+'%',c.user.id]);
  const row=(await tx.query('insert into public.verification(id,identifier,value,"expiresAt","createdAt","updatedAt")values($1,$2,$3,clock_timestamp()+interval \'15 minutes\',clock_timestamp(),clock_timestamp())returning "expiresAt"',[id,prefix+digest(token),JSON.stringify(data)])).rows[0];
  await event(tx,a,'stores.recovery_issued',id,{storeId:store.id,buyerId:c.user.id,recipientEmailHash:digest(i.email),verificationMethod:i.verificationMethod,verificationReference:i.verificationReference,delivery:'MANUAL_VERIFIED_CONTACT'});
  return {id,storeId:store.id,email:i.email,expiresAt:row.expiresAt,recoveryUrl:`${origin}/recover#recovery=${token}`,emailSent:false,delivery:'MANUAL_VERIFIED_CONTACT'};
 });
}
export async function listCustomerRecoveries(a:Actor){runtimeCheck();return serviceTransaction(async tx=>{await operatorScope(tx,a);const rows=(await tx.query(`select id,${envelopeSql} as data,"expiresAt" from public.verification where identifier like $1 and (${envelopeSql})->>'tenantId'=$2 and (${envelopeSql})->>'workspaceId'=$3 and "expiresAt">clock_timestamp() order by "createdAt" desc limit 100`,[prefix+'%',a.tenantId,a.workspaceId])).rows;return {recoveries:rows.map(r=>({id:r.id,email:r.data.email,storeId:r.data.storeId,expiresAt:r.expiresAt}))};});}
export async function revokeCustomerRecovery(a:Actor,id:unknown){runtimeCheck();const key=parse(z.uuid(),id);return serviceTransaction(async tx=>{await operatorScope(tx,a);const initial=(await tx.query('select * from public.verification where id=$1 and identifier like $2',[key,prefix+'%'])).rows[0] as Recovery|undefined;if(!initial)fail('NOT_FOUND',404);const d=saved(initial);if(d.tenantId!==a.tenantId||d.workspaceId!==a.workspaceId)fail('NOT_FOUND',404);await lockStorePolicy(tx,a,d.storeId);await tx.query('delete from public.verification where id=$1',[key]);await event(tx,a,'stores.recovery_revoked',key,{storeId:d.storeId});return {revoked:true};});}
export async function inspectCustomerRecovery(token:string,identity?:Identity){runtimeCheck();return serviceTransaction(async tx=>{const {row,data,store}=await context(tx,token,identity);return {email:data.email,storeTitle:store.title,expiresAt:row.expiresAt};});}
export async function completeCustomerRecovery(input:unknown,identity?:Identity){
 runtimeCheck();const i=parse(z.object({token:tokenSchema,password:z.string().min(12).max(128)}).strict(),input);
 // Reject invalid/expired links before expensive hashing. Recheck under locks
 // after hashing to handle expiry, revocation and concurrent redemption safely.
 await inspectCustomerRecovery(i.token,identity);
 const password=await hashPassword(i.password);
 return serviceTransaction(async tx=>{const {row,data,operator,store}=await context(tx,i.token,identity);
  await tx.query('update public."account" set password=$1,"updatedAt"=clock_timestamp() where id=$2 and "userId"=$3 and "providerId"=\'credential\'',[password,data.credentialId,data.userId]);
  await tx.query('delete from public."session" where "userId"=$1',[data.userId]);
  await tx.query(`delete from public.verification where (identifier like $1 and (${envelopeSql})->>'userId'=$2) or (identifier like 'reset-password:%' and value=$2)`,[prefix+'%',data.userId]);
  await event(tx,operator,'stores.recovery_completed',row.id,{storeId:data.storeId,buyerId:data.userId,sessionsRevoked:true});
  return {recovered:true,signInRequired:true,sessionsRevoked:true,storePath:'/'+store.data.slug};
 });
}
function responseError(e:unknown){const r=errorResponse(e);for(const [k,v] of Object.entries(privateHeaders))r.headers.set(k,v);return r;}
export async function customerRecoveryGET(req:Request){try{const {actor}=await currentActor(req.headers);return Response.json(await listCustomerRecoveries(actor),{headers:privateHeaders});}catch(e){return responseError(e);}}
export async function customerRecoveryPOST(req:Request){try{originCheck(req);const i=parse(z.discriminatedUnion('action',[z.object({action:z.literal('issue'),input:issueSchema}).strict(),z.object({action:z.literal('revoke'),id:z.uuid()}).strict()]),await boundedJson(req,4096));const {actor}=await currentActor(req.headers);return Response.json(i.action==='issue'?await issueCustomerRecovery(actor,i.input):await revokeCustomerRecovery(actor,i.id),{headers:privateHeaders});}catch(e){return responseError(e);}}
export async function customerRecoveryCompletePOST(req:Request){try{originCheck(req);const i=parse(z.discriminatedUnion('action',[z.object({action:z.literal('inspect'),token:tokenSchema}).strict(),z.object({action:z.literal('complete'),token:tokenSchema,password:z.string().min(12).max(128)}).strict()]),await boundedJson(req,4096));const identity=(await getAuth().api.getSession({headers:req.headers}))?.user;return Response.json(i.action==='inspect'?await inspectCustomerRecovery(i.token,identity):await completeCustomerRecovery({token:i.token,password:i.password},identity),{headers:privateHeaders});}catch(e){return responseError(e);}}
