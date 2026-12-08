/** Trusted provisioning command only. Deliberately not exported through an HTTP route. */
import {randomUUID} from 'node:crypto';
import {hashPassword} from 'better-auth/crypto';
import {fail,text,type Tx} from '../../kernel/src';
export async function createInitialOperator(tx:Pick<Tx,'query'>,input:{tenantId:string;workspaceId:string;email:string;name:string;password:string}){
 const {tenantId,workspaceId}=input,email=text(input.email,254).toLowerCase(),name=text(input.name,120);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[0-9a-f-]{36}$/i.test(tenantId)||!/^[0-9a-f-]{36}$/i.test(workspaceId))fail('OPERATOR_CONFIGURATION_INVALID',400);
 if(typeof input.password!=='string'||input.password.length<16||input.password.length>128)fail('OPERATOR_STRONG_PASSWORD_REQUIRED',400);
 await tx.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[`initial-operator/${tenantId}/${workspaceId}`]);
 if(!(await tx.query('select id from public.workspaces where tenant_id=$1 and id=$2',[tenantId,workspaceId])).rowCount)fail('APPROVED_WORKSPACE_NOT_FOUND');
 if((await tx.query(`select m.user_id from public.memberships m join public.account a on a."userId"=m.user_id and a."providerId"='credential' where m.tenant_id=$1 and m.workspace_id=$2 and m.role='owner' limit 1`,[tenantId,workspaceId])).rowCount)fail('INITIAL_OPERATOR_ALREADY_CONFIGURED');
 // Never reset an existing account, elevate an existing identity, or reuse its password.
 if((await tx.query('select id from public."user" where lower(email)=$1',[email])).rowCount)fail('EXISTING_IDENTITY_REQUIRES_REVIEW');
 const id=randomUUID();await tx.query('insert into public."user"(id,name,email,"emailVerified") values($1,$2,$3,false)',[id,name,email]);
 await tx.query('insert into public."account"(id,"accountId","providerId","userId",password) values($1,$2,\'credential\',$2,$3)',[randomUUID(),id,await hashPassword(input.password)]);
 await tx.query('insert into public.memberships(user_id,tenant_id,workspace_id,role) values($1,$2,$3,\'owner\')',[id,tenantId,workspaceId]);
 return {created:true,userId:id,passwordChanged:false,publicSignupEnabled:false};
}
